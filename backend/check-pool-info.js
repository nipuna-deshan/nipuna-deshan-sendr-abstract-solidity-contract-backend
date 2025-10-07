require('dotenv').config();
const { ethers } = require('ethers');

/**
 * check-pool-info.js
 * --------------------------------------------------
 * Utility to check information about a Uniswap V3 pool
 * 
 * Usage:
 *   node backend/check-pool-info.js <POOL_ADDRESS>
 */

async function main() {
  const args = process.argv.slice(2);
  const poolAddress = args[0] || '0x039aa52acb78080cE70a7cA84f2229FcAAe14E55'; // Your pool address
  const rpcUrl = process.env.RPC_URL || 'https://api.testnet.abs.xyz';

  const provider = new ethers.JsonRpcProvider(rpcUrl);

  const poolAbi = [
    'function token0() external view returns (address)',
    'function token1() external view returns (address)',
    'function fee() external view returns (uint24)',
    'function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)',
    'function liquidity() external view returns (uint128)',
    'function tickSpacing() external view returns (int24)',
    'function maxLiquidityPerTick() external view returns (uint128)'
  ];

  const tokenAbi = [
    'function name() external view returns (string)',
    'function symbol() external view returns (string)',
    'function decimals() external view returns (uint8)',
    'function totalSupply() external view returns (uint256)',
    'function balanceOf(address) external view returns (uint256)'
  ];

  const pool = new ethers.Contract(poolAddress, poolAbi, provider);

  console.log(`\n🏊 Pool Information for: ${poolAddress}`);
  console.log('='.repeat(60));

  try {
    // Basic pool info
    const token0Address = await pool.token0();
    const token1Address = await pool.token1();
    const fee = await pool.fee();
    const liquidity = await pool.liquidity();
    const slot0 = await pool.slot0();

    console.log(`Token 0: ${token0Address}`);
    console.log(`Token 1: ${token1Address}`);
    console.log(`Fee Tier: ${Number(fee) / 10000}%`);
    console.log(`Current Liquidity: ${liquidity.toString()}`);
    console.log(`Current Tick: ${slot0.tick}`);
    console.log(`sqrt(Price): ${slot0.sqrtPriceX96.toString()}`);

    // Get token details
    const token0 = new ethers.Contract(token0Address, tokenAbi, provider);
    const token1 = new ethers.Contract(token1Address, tokenAbi, provider);

    const [name0, symbol0, decimals0] = await Promise.all([
      token0.name().catch(() => 'Unknown'),
      token0.symbol().catch(() => 'UNK'),
      token0.decimals().catch(() => 18)
    ]);

    const [name1, symbol1, decimals1] = await Promise.all([
      token1.name().catch(() => 'WETH'),
      token1.symbol().catch(() => 'WETH'),
      token1.decimals().catch(() => 18)
    ]);

    console.log(`\n📊 Token Details:`);
    console.log(`Token 0: ${name0} (${symbol0}) - ${token0Address}`);
    console.log(`Token 1: ${name1} (${symbol1}) - ${token1Address}`);

    // Calculate price
    const price = (Number(slot0.sqrtPriceX96) / (2 ** 96)) ** 2;
    const token0PerToken1 = price * (10 ** (Number(decimals1) - Number(decimals0)));
    const token1PerToken0 = 1 / token0PerToken1;

    console.log(`\n💰 Current Prices:`);
    console.log(`1 ${symbol1} = ${token0PerToken1.toFixed(6)} ${symbol0}`);
    console.log(`1 ${symbol0} = ${token1PerToken0.toFixed(6)} ${symbol1}`);

    // Pool balances
    const balance0 = await token0.balanceOf(poolAddress);
    const balance1 = await token1.balanceOf(poolAddress);

    console.log(`\n🏦 Pool Balances:`);
    console.log(`${symbol0}: ${ethers.formatUnits(balance0, decimals0)}`);
    console.log(`${symbol1}: ${ethers.formatUnits(balance1, decimals1)}`);

    console.log(`\n🔗 Links:`);
    console.log(`Pool on Explorer: https://sepolia.abscan.org/address/${poolAddress}`);
    console.log(`Token 0 on Explorer: https://sepolia.abscan.org/address/${token0Address}`);
    console.log(`Token 1 on Explorer: https://sepolia.abscan.org/address/${token1Address}`);

  } catch (err) {
    console.error('❌ Error fetching pool info:', err.message);
  }
}

main().catch((err) => {
  console.error('❌ Error:', err.message);
  process.exit(1);
}); 