require('dotenv').config();
const { ethers } = require('ethers');

/**
 * debug-finalize-curve.js
 * --------------------------------------------------
 * Utility script to call getFinalizeCurveDebugData() on a deployed BondingCurve
 * contract and log all the returned variables for debugging purposes.
 * 
 * Usage:
 *   node backend/debug-finalize-curve.js <BONDING_CURVE_ADDRESS>
 *
 * Prerequisites (via .env or shell vars):
 *   RPC_URL               – JSON-RPC endpoint (defaults to Abstract testnet)
 */

async function main() {
  const args = process.argv.slice(2);
  const curveAddress = "0xc53fb0616bbb467aa36687d55b394f06cf852bc6";
  const rpcUrl = process.env.RPC_URL || 'https://api.testnet.abs.xyz';

  if (!curveAddress) {
    throw new Error('Bonding curve address not supplied. Provide it as the first CLI argument or via BONDING_CURVE_ADDRESS env var');
  }

  const provider = new ethers.JsonRpcProvider(rpcUrl);

  const abi = [
    'function getFinalizeCurveDebugData() external view returns (tuple(uint256 totalETHCollected, uint256 bondingTarget, uint256 virtualEth, uint256 ethReserve, uint256 actualEthReserve, uint256 tokenReserve, bool isFinalized, uint8 currentPhase, uint256 contractEthBalance, uint256 contractTokenBalance, address uniswapV3Factory, address positionManager, address weth, address feeTo, uint24 poolFee, uint24 sellFee, uint256 minContribution, address tokenAddress, address lockContractAddress, address contractOwner, uint256 tokenAllowanceToPositionManager))'
  ];

  const curve = new ethers.Contract(curveAddress, abi, provider);

  console.log(`\n➡️  Fetching debug data from BondingCurve at ${curveAddress}`);

  try {
    const data = await curve.getFinalizeCurveDebugData();
    console.log('\nDebug Data:');
    console.log('---------------------------');
    console.log(`Total ETH Collected: ${ethers.formatEther(data.totalETHCollected)} ETH`);
    console.log(`Bonding Target: ${ethers.formatEther(data.bondingTarget)} ETH`);
    console.log(`Virtual ETH: ${ethers.formatEther(data.virtualEth)} ETH`);
    console.log(`ETH Reserve: ${ethers.formatEther(data.ethReserve)} ETH`);
    console.log(`Actual ETH Reserve: ${ethers.formatEther(data.actualEthReserve)} ETH`);
    console.log(`Token Reserve: ${ethers.formatUnits(data.tokenReserve, 18)} Tokens`); // Assuming 18 decimals
    console.log(`Is Finalized: ${data.isFinalized}`);
    console.log(`Current Phase: ${data.currentPhase} (0=Bonding, 1=Finalized)`);
    console.log(`Contract ETH Balance: ${ethers.formatEther(data.contractEthBalance)} ETH`);
    console.log(`Contract Token Balance: ${ethers.formatUnits(data.contractTokenBalance, 18)} Tokens`);
    console.log(`Uniswap V3 Factory: ${data.uniswapV3Factory}`);
    console.log(`Position Manager: ${data.positionManager}`);
    console.log(`WETH: ${data.weth}`);
    console.log(`Fee To: ${data.feeTo}`);
    console.log(`Pool Fee: ${Number(data.poolFee) / 100}%`); // Convert BigInt to number
    console.log(`Sell Fee: ${Number(data.sellFee) / 100}%`);
    console.log(`Min Contribution: ${ethers.formatEther(data.minContribution)} ETH`);
    console.log(`Token Address: ${data.tokenAddress || 'N/A'}`);
    console.log(`Lock Contract: ${data.lockContractAddress || 'N/A'}`);
    console.log(`Contract Owner: ${data.contractOwner || 'N/A'}`);
    console.log(`Token Allowance to Position Manager: ${data.tokenAllowanceToPositionManager != null ? ethers.formatUnits(data.tokenAllowanceToPositionManager, 18) : 'N/A'} Tokens`);
    console.log('---------------------------');
    console.log(data);
  } catch (err) {
    console.error('❌ Error fetching debug data:', err.message);
  }
}

main().catch((err) => {
  console.error('❌ Error:', err.message);
  process.exit(1);
}); 