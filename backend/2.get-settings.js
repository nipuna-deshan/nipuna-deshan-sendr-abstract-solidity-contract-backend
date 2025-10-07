require('dotenv').config();
const { ethers } = require('ethers');

/**
 * get-settings.js
 * --------------------------------------------------
 * Fetches the BondingCurveSettings struct from either a Factory contract
 * or directly from a BondingCurve instance and prints the values in a
 * human-readable form.
 *
 * Usage:
 *   node scripts/get-settings.js <CONTRACT_ADDRESS>
 *
 * The script autodetects whether the contract is a Factory (has
 * `getBondingCurveSettings()` in the implementation code but **not**
 * `tokenReserve()`) or a BondingCurve (which has both).
 *
 * Environment vars (optional):
 *   RPC_URL   – JSON-RPC endpoint (defaults to Abstract testnet)
 */

async function main() {
  const rpcUrl = process.env.RPC_URL || 'https://api.testnet.abs.xyz';
  // factory contract address
  const factoryAddr = process.env.FACTORY_ADDRESS;

  if (!factoryAddr) {
    console.error('⚠️  Usage: node scripts/get-settings.js <CONTRACT_ADDRESS>');
    process.exit(1);
  }

  const provider = new ethers.JsonRpcProvider(rpcUrl);

  // Minimal ABI with just the calls we need
  const factoryAbi = [
    'function getBondingCurveSettings() view returns (tuple(uint256 virtualEth, uint256 bondingTarget, uint256 minContribution, uint24 poolFee, uint24 sellAdminFee, uint24 sellOwnerFee, uint24 buyFee, uint24 graduateFee, address uniswapV3Factory, address positionManager, address weth, address feeTo, uint256 creatorFee, uint256 adminFee))'
  ];

  const curveExtraAbi = [
    'function tokenReserve() view returns (uint256)',
    'function ethReserve() view returns (uint256)'
  ];

  let type = 'Factory';
  let contract = new ethers.Contract(factoryAddr, [...factoryAbi, ...curveExtraAbi], provider);

  // Try to detect if tokenReserve call exists
  try {
    await contract.tokenReserve();
    type = 'BondingCurve';
  } catch (_) {
    // call failed – likely factory
    contract = new ethers.Contract(factoryAddr, factoryAbi, provider);
  }

  const settings = await contract.getBondingCurveSettings();

  const fmtWei = (v) => ethers.formatEther(v);

  console.log(`\nSettings for ${factoryAddr} (${type}):\n`);

  console.log(`Current Reserves (only for BondingCurve): ${settings}`);
  console.table({
    virtualEth       : fmtWei(settings.virtualEth) + ' ETH',
    bondingTarget    : fmtWei(settings.bondingTarget) + ' ETH',
    minContribution  : fmtWei(settings.minContribution) + ' ETH',
    poolFee          : Number(settings.poolFee) + ' ppm',
    sellAdminFee     : (Number(settings.sellAdminFee) / 100) + ' %',
    sellOwnerFee     : (Number(settings.sellOwnerFee) / 100) + ' %',
    buyFee           : (Number(settings.buyFee) / 100) + ' %',
    graduateFee      : (Number(settings.graduateFee) / 100) + ' %',
    uniswapV3Factory : settings.uniswapV3Factory,
    positionManager  : settings.positionManager,
    weth             : settings.weth,
    feeTo            : settings.feeTo,
    creatorFee       : (Number(settings.creatorFee) / 100) + ' %',
    adminFee         : (Number(settings.adminFee) / 100) + ' %'
  });
}

main().catch((err) => {
  console.error('❌ Error:', err.message);
  process.exit(1);
}); 