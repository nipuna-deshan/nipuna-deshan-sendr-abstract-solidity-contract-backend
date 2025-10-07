require('dotenv').config();
const { ethers } = require('ethers');

/**
 * finalize-curve.js
 * --------------------------------------------------
 * Enhanced utility that calls `finalizeCurve()` on a deployed BondingCurve
 * contract with comprehensive debugging and error handling.
 */

async function main() {
  const rpcUrl = process.env.RPC_URL || 'https://api.testnet.abs.xyz';
  const signerKey = process.env.ADMIN_PRIVATE_KEY || process.env.ADMIN_MNEMONIC;
  const ownerKey = process.env.OWNER_PRIVATE_KEY || process.env.OWNER_MNEMONIC; // Add support for owner key
  const curveAddress = "0x0eeda0527eed1dd6825897d347e5467ca1ede1fa" // Your deployed bonding curve address

  if (!signerKey) {
    throw new Error('ADMIN_PRIVATE_KEY or ADMIN_MNEMONIC must be provided in the environment');
  }
  if (!curveAddress) {
    throw new Error('Bonding curve address not supplied. Provide it either as the first CLI argument or via the BONDING_CURVE_ADDRESS env var');
  }

  const provider = new ethers.JsonRpcProvider(rpcUrl);
  
  // Try to use owner key if available, otherwise use admin key
  const useOwnerKey = ownerKey && ownerKey !== signerKey;
  const finalKey = useOwnerKey ? ownerKey : signerKey;
  
  const wallet = finalKey.includes(' ')
    ? ethers.Wallet.fromPhrase(finalKey, provider)
    : new ethers.Wallet(finalKey, provider);

  const fullAbi = [
    'function finalizeCurve() external returns (uint256 amount, uint256 fee)',
    'function currentPhase() view returns (uint8)',
    'function isFinalized() view returns (bool)',
    'function getBondingCurveSettings() view returns (tuple(uint256 virtualEth,uint256 bondingTarget,uint256 minContribution,uint24 poolFee,uint24 sellFee,address uniswapV3Factory,address positionManager,address weth,address feeTo))',
    'function totalETHCollected() view returns (uint256)',
    'function owner() view returns (address)',
    'function token() view returns (address)',
    'function lockContract() view returns (address)',
    'function ethReserve() view returns (uint256)',
    'function tokenReserve() view returns (uint256)',
    'function getFinalizeCurveDebugData() view returns (tuple(uint256 totalETHCollected,uint256 bondingTarget,uint256 virtualEth,uint256 ethReserve,uint256 actualEthReserve,uint256 tokenReserve,bool isFinalized,uint8 currentPhase,uint256 contractEthBalance,uint256 contractTokenBalance,address uniswapV3Factory,address positionManager,address weth,address feeTo,uint24 poolFee,uint24 sellFee,uint256 minContribution,address tokenAddress,address lockContractAddress,address contractOwner,uint256 tokenAllowanceToPositionManager))',
    'event CurveFinalized(address indexed pool, uint256 indexed tokenId)',
    // Add common error signatures for better decoding
    'error CannotFinalizeYet()',
    'error AlreadyFinalized()',
    'error ZeroAddress()',
    'error InvalidPhase()'
  ];

  const tokenAbi = [
    'function balanceOf(address) view returns (uint256)',
    'function allowance(address owner, address spender) view returns (uint256)'
  ];

  // Sanity-check: does code exist at this address?
  const code = await provider.getCode(curveAddress);
  if (code === '0x') {
    console.error(`❌ No contract code at ${curveAddress}. Are you on the right network?`);
    return;
  }

  const curve = new ethers.Contract(curveAddress, fullAbi, wallet);

  console.log(`\n🔍 PRE-FINALIZATION CHECKS`);
  console.log('='.repeat(50));
  console.log(`Contract: ${curveAddress}`);
  console.log(`Sender: ${wallet.address}${useOwnerKey ? ' (using OWNER key)' : ' (using ADMIN key)'}`);

  try {
    // Get comprehensive debug data
    console.log('\n📊 Contract State:');
    const debugData = await curve.getFinalizeCurveDebugData();
    
    console.log(`✓ Total ETH Collected: ${ethers.formatEther(debugData.totalETHCollected)} ETH`);
    console.log(`✓ Bonding Target: ${ethers.formatEther(debugData.bondingTarget)} ETH`);
    console.log(`✓ Virtual ETH: ${ethers.formatEther(debugData.virtualEth)} ETH`);
    console.log(`✓ ETH Reserve: ${ethers.formatEther(debugData.ethReserve)} ETH`);
    console.log(`✓ Actual ETH Reserve: ${ethers.formatEther(debugData.actualEthReserve)} ETH`);
    console.log(`✓ Token Reserve: ${ethers.formatUnits(debugData.tokenReserve, 18)} tokens`);
    console.log(`✓ Contract ETH Balance: ${ethers.formatEther(debugData.contractEthBalance)} ETH`);
    console.log(`✓ Contract Token Balance: ${ethers.formatUnits(debugData.contractTokenBalance, 18)} tokens`);
    console.log(`✓ Is Finalized: ${debugData.isFinalized}`);
    console.log(`✓ Current Phase: ${debugData.currentPhase} (0=Bonding, 1=Finalized)`);
    console.log(`✓ Contract Owner: ${debugData.contractOwner}`);
    console.log(`✓ Token Address: ${debugData.tokenAddress}`);
    console.log(`✓ Lock Contract: ${debugData.lockContractAddress}`);

    console.log('\n🏭 Uniswap Settings:');
    console.log(`✓ Factory: ${debugData.uniswapV3Factory}`);
    console.log(`✓ Position Manager: ${debugData.positionManager}`);
    console.log(`✓ WETH: ${debugData.weth}`);
    console.log(`✓ Pool Fee: ${debugData.poolFee}`);
    console.log(`✓ Token Allowance to PM: ${ethers.formatUnits(debugData.tokenAllowanceToPositionManager, 18)}`);

    // Token ordering debug section
    console.log('\n🔄 Token Ordering Analysis:');
    const tokenAddress = debugData.tokenAddress;
    const wethAddress = debugData.weth;
    const tokenIs0 = tokenAddress.toLowerCase() < wethAddress.toLowerCase();
    console.log(`✓ Token Address: ${tokenAddress}`);
    console.log(`✓ WETH Address: ${wethAddress}`);
    console.log(`✓ Token is token0: ${tokenIs0}`);
    console.log(`✓ Expected pool order:`);
    console.log(`   - token0: ${tokenIs0 ? tokenAddress : wethAddress} ${tokenIs0 ? '(Your Token)' : '(WETH)'}`);
    console.log(`   - token1: ${tokenIs0 ? wethAddress : tokenAddress} ${tokenIs0 ? '(WETH)' : '(Your Token)'}`);
    
    // Calculate expected price ratios with better precision
    const ethReserveFormatted = parseFloat(ethers.formatEther(debugData.ethReserve));
    const tokenReserveFormatted = parseFloat(ethers.formatUnits(debugData.tokenReserve, 18));
    
    if (ethReserveFormatted > 0 && tokenReserveFormatted > 0) {
      const priceTokenPerEth = tokenReserveFormatted / ethReserveFormatted;
      const priceEthPerToken = ethReserveFormatted / tokenReserveFormatted;
      
      console.log(`✓ Current Rates:`);
      console.log(`   - ${priceTokenPerEth.toFixed(6)} tokens per ETH`);
      console.log(`   - ${priceEthPerToken.toExponential(6)} ETH per token`);
      
      // Show the actual numbers that will be used in sqrtPriceX96 calculation
      console.log(`✓ For sqrtPriceX96 calculation:`);
      console.log(`   - ETH Reserve: ${debugData.ethReserve.toString()} wei`);
      console.log(`   - Token Reserve: ${debugData.tokenReserve.toString()} wei`);
      
      // Check for potential overflow
      const Q96 = 2n ** 96n;
      const maxSafeInt = 2n ** 252n; // Leave some buffer
      
      if (tokenIs0) {
        const numerator = debugData.ethReserve * Q96;
        console.log(`   - Safe calculation check (ETH*Q96): ${numerator < maxSafeInt ? '✅' : '❌'} ${numerator.toString()}`);
        console.log(`   - Uniswap Price (token1/token0): ${priceEthPerToken.toExponential(6)} ETH per token`);
      } else {
        const numerator = debugData.tokenReserve * Q96;
        console.log(`   - Safe calculation check (Token*Q96): ${numerator < maxSafeInt ? '✅' : '❌'} ${numerator.toString()}`);
        console.log(`   - Uniswap Price (token0/token1): ${priceEthPerToken.toExponential(6)} ETH per token`);
      }
    }

    // Check pre-conditions
    console.log('\n✅ Pre-condition Checks:');
    
    const canFinalize = debugData.totalETHCollected >= debugData.bondingTarget;
    console.log(`${canFinalize ? '✅' : '❌'} Bonding target reached: ${ethers.formatEther(debugData.totalETHCollected)} >= ${ethers.formatEther(debugData.bondingTarget)}`);
    
    const notFinalized = !debugData.isFinalized;
    console.log(`${notFinalized ? '✅' : '❌'} Not already finalized: ${!debugData.isFinalized}`);
    
    const correctPhase = debugData.currentPhase === 0n;
    console.log(`${correctPhase ? '✅' : '❌'} In bonding phase: ${debugData.currentPhase === 0n}`);
    
    const hasEthBalance = debugData.contractEthBalance > 0n;
    console.log(`${hasEthBalance ? '✅' : '❌'} Has ETH balance: ${ethers.formatEther(debugData.contractEthBalance)} ETH`);
    
    const hasTokenBalance = debugData.contractTokenBalance > 0n;
    console.log(`${hasTokenBalance ? '✅' : '❌'} Has token balance: ${ethers.formatUnits(debugData.contractTokenBalance, 18)} tokens`);
    
    const validOwner = debugData.contractOwner !== ethers.ZeroAddress;
    console.log(`${validOwner ? '✅' : '❌'} Valid owner: ${debugData.contractOwner}`);
    
    const validAddresses = debugData.uniswapV3Factory !== ethers.ZeroAddress && 
                           debugData.positionManager !== ethers.ZeroAddress && 
                           debugData.weth !== ethers.ZeroAddress &&
                           debugData.lockContractAddress !== ethers.ZeroAddress;
    console.log(`${validAddresses ? '✅' : '❌'} All addresses valid`);

    // Check if sender is owner (informational only - ownership not required for finalization)
    const isOwner = wallet.address.toLowerCase() === debugData.contractOwner.toLowerCase();
    console.log(`${isOwner ? '✅' : 'ℹ️ '} Sender is owner: ${isOwner} ${!isOwner ? '(not required for finalization)' : ''}`);
    
    if (!isOwner) {
      console.log(`\nℹ️  NOTE: Anyone can finalize when bonding target is reached!`);
      console.log(`   Contract Owner: ${debugData.contractOwner}`);
      console.log(`   Current Sender: ${wallet.address}`);
      console.log(`   LP NFT will be locked for the owner's benefit`);
    }

    // Pre-flight check with static call
    console.log('\n🧪 Static Call Test:');
    try {
      const staticResult = await curve.finalizeCurve.staticCall();
      console.log('✅ Static call successful!');
      console.log(`   Amount: ${ethers.formatEther(staticResult.amount)} ETH`);
      console.log(`   Fee: ${staticResult.fee.toString()}`);
    } catch (staticError) {
      console.log('❌ Static call failed:', staticError.message);
      
      // Try to decode the error
      if (staticError.data) {
        console.log('   Error data:', staticError.data);
        try {
          const decoded = curve.interface.parseError(staticError.data);
          console.log('   Decoded error:', decoded.name, decoded.args);
        } catch (decodeErr) {
          console.log('   Could not decode error data');
        }
      }
      
      console.log('\n❌ Cannot proceed - static call failed. Fix the issues above first.');
      return;
    }

    if (!canFinalize || !notFinalized || !validOwner || !validAddresses) {
      console.log('\n❌ Pre-conditions not met. Cannot proceed with finalization.');
      if (!canFinalize) console.log('   - Bonding target not reached');
      if (!notFinalized) console.log('   - Already finalized');
      if (!validOwner) console.log('   - Invalid contract owner');
      if (!validAddresses) console.log('   - Invalid system addresses');
      return;
    }

    // Proceed with actual transaction
    console.log('\n🚀 EXECUTING FINALIZE CURVE');
    console.log('='.repeat(50));
    
    // Estimate gas first
    try {
      const gasEstimate = await curve.finalizeCurve.estimateGas();
      console.log(`⛽ Gas estimate: ${gasEstimate.toString()}`);
    } catch (gasError) {
      console.log('❌ Gas estimation failed:', gasError.message);
      if (gasError.data) {
        console.log('   Error data:', gasError.data);
        try {
          const decoded = curve.interface.parseError(gasError.data);
          console.log('   Decoded error:', decoded.name, decoded.args);
        } catch (decodeErr) {
          console.log('   Could not decode error data');
        }
      }
      return;
    }

    const tx = await curve.finalizeCurve();
    console.log('⏳ Transaction sent:', tx.hash);
    const receipt = await tx.wait();
    console.log('✅ Curve finalized in block', receipt.blockNumber);
    
    // Parse events
    for (const log of receipt.logs) {
      try {
        const parsed = curve.interface.parseLog(log);
        if (parsed.name === 'CurveFinalized') {
          console.log(`   🏊 Pool address: ${parsed.args.pool}`);
          console.log(`   🎫 LP tokenId: ${parsed.args.tokenId}`);
        }
      } catch (err) {
        /* ignore unparseable logs */
      }
    }

  } catch (err) {
    console.error('❌ Error during finalization:', err.message);
    
    // Enhanced error decoding
    if (err.data) {
      console.log('Error data:', err.data);
      try {
        const decoded = curve.interface.parseError(err.data);
        console.log('Decoded error:', decoded.name, decoded.args);
      } catch (decodeErr) {
        console.log('Could not decode error data');
      }
    }
    
    if (err.code === 'CALL_EXCEPTION') {
      console.log('This is a contract revert. Check the pre-conditions above.');
    }
  }
}

main().catch((err) => {
  console.error('❌ Error:', err.message);
  process.exit(1);
}); 