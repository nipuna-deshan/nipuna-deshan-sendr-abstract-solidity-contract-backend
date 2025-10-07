require('dotenv').config();
const { ethers } = require('ethers');

/**
 * update-factory-settings.js
 * --------------------------------------------------
 * Updates the BondingCurveSettings of an already-initialized Factory.
 * Use this if the factory was initialised with wrong Uniswap/WETH
 * addresses.  Already deployed bonding curves KEEP their own settings;
 * the update only affects curves deployed *after* the change.
 *
 * Usage:
 *   node scripts/update-factory-settings.js <FACTORY_ADDRESS>
 *
 * Environment vars:
 *   RPC_URL             – JSON-RPC endpoint (defaults to Abstract testnet)
 *   ADMIN_PRIVATE_KEY   – owner key that can call update (or ADMIN_MNEMONIC)
 */

async function main() {
  const rpcUrl = process.env.RPC_URL || 'https://api.testnet.abs.xyz';
  const signerKey = process.env.ADMIN_PRIVATE_KEY || process.env.ADMIN_MNEMONIC;
  const factoryAddr = process.env.FACTORY_ADDRESS;

  if (!signerKey) throw new Error('Missing ADMIN_PRIVATE_KEY/ADMIN_MNEMONIC');
  if (!factoryAddr) {
    console.error('⚠️  Usage: node scripts/update-factory-settings.js <FACTORY_ADDRESS>');
    process.exit(1);
  }

  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const wallet = signerKey.includes(' ')
    ? ethers.Wallet.fromPhrase(signerKey, provider)
    : new ethers.Wallet(signerKey, provider);

  const abi = [
    'function updateBondingCurveSettings((uint256,uint256,uint256,uint24,uint24,uint24,uint24,uint24,address,address,address,address, uint256,uint256)) external',
    'function getBondingCurveSettings() view returns (tuple(uint256 virtualEth,uint256 bondingTarget,uint256 minContribution,uint24 poolFee,uint24 sellAdminFee,uint24 sellOwnerFee,uint24 buyFee,uint24 graduateFee,address uniswapV3Factory,address positionManager,address weth,address feeTo, uint256 creatorFee, uint256 adminFee))'
  ];

  const factory = new ethers.Contract(factoryAddr, abi, wallet);

  const newSettings = {
    virtualEth:        ethers.parseEther('1'),
    bondingTarget:     ethers.parseEther('0.4'),
    minContribution:   ethers.parseEther('0.00003'),
    poolFee:           3000,
    sellAdminFee: 100,                          // 1% sell admin fee (100 = 1%)
    sellOwnerFee: 100,                          // 1% sell owner fee (100 = 1%)
    buyFee: 100,                                // 1% buy fee (100 = 1%)
    graduateFee: 100,   
    uniswapV3Factory:  '0x2E17FF9b877661bDFEF8879a4B31665157a960F0',
    positionManager:   '0x069f199763c045A294C7913E64bA80E5F362A5d7',
    weth:              '0x9EDCde0257F2386Ce177C3a7FCdd97787F0D841d',
    feeTo:             wallet.address,
    creatorFee:       100,
    adminFee:         100
  };

  const tupleParams = [
    newSettings.virtualEth,
    newSettings.bondingTarget,
    newSettings.minContribution,
    newSettings.poolFee,
    newSettings.sellAdminFee,
    newSettings.sellOwnerFee,
    newSettings.buyFee,
    newSettings.graduateFee,
    newSettings.uniswapV3Factory,
    newSettings.positionManager,
    newSettings.weth,
    newSettings.feeTo,
    newSettings.creatorFee,
    newSettings.adminFee
  ];

  console.log('\nCurrent settings:');
  console.log(await factory.getBondingCurveSettings());

  console.log('\n🚀 Sending updateBondingCurveSettings…');
  const tx = await factory.updateBondingCurveSettings(tupleParams);
  console.log('⏳ Tx:', tx.hash);
  await tx.wait();

  console.log('\n✅ Updated settings:');
  console.log(await factory.getBondingCurveSettings());
}

main().catch((err) => {
  console.error('❌ Error:', err.message);
  process.exit(1);
}); 