require('dotenv').config();
const { ethers } = require('ethers');

/**
 * get-event-logs.js
 * --------------------------------------------------
 * Fetches TokensPurchased and TokensSold event logs from a BondingCurve contract
 * with the updated event signatures that include ethReserve and tokenReserve.
 *
 * Usage:
 *   node get-event-logs.js [CONTRACT_ADDRESS] [FROM_BLOCK] [TO_BLOCK]
 *
 * Arguments:
 *   CONTRACT_ADDRESS - BondingCurve contract address (optional, uses env var if not provided)
 *   FROM_BLOCK       - Starting block number (optional, defaults to 0)
 *   TO_BLOCK         - Ending block number (optional, defaults to 'latest')
 *
 * Examples:
 *   node get-event-logs.js
 *   node get-event-logs.js 0x1234...
 *   node get-event-logs.js 0x1234... 1000000 latest
 */

async function main() {
  const rpcUrl = process.env.RPC_URL || 'https://api.testnet.abs.xyz';
  
  // Get contract address from command line or environment
  const contractAddress = "0x9b559b77cf3bc5283feefd7b02c1b5b9f09ab453";
  const fromBlock = process.argv[3] ? parseInt(process.argv[3]) : 0;
  const toBlock = process.argv[4] || 'latest';

  if (!contractAddress) {
    console.error('⚠️  Usage: node get-event-logs.js [CONTRACT_ADDRESS] [FROM_BLOCK] [TO_BLOCK]');
    console.error('💡 Or set BONDING_CURVE_ADDRESS in .env file');
    process.exit(1);
  }

  console.log(`🔍 Fetching event logs for contract: ${contractAddress}`);
  console.log(`📦 Block range: ${fromBlock} to ${toBlock}`);
  console.log(`🌐 RPC URL: ${rpcUrl}\n`);

  const provider = new ethers.JsonRpcProvider(rpcUrl);

  // Updated ABI with new event signatures including ethReserve and tokenReserve
  const bondingCurveAbi = [
    // Updated TokensPurchased event
    `event TokensPurchased(
      address indexed buyer,
      uint256 ethAmount,
      uint256 tokenAmount,
      uint256 currentPrice,
      uint256 ethReserve,
      uint256 tokenReserve
    )`,
    // Updated TokensSold event
    `event TokensSold(
      address indexed seller,
      uint256 tokenAmount,
      uint256 ethAmount,
      uint256 fee,
      uint256 currentPrice,
      uint256 ethReserve,
      uint256 tokenReserve
    )`,
    // Other events for completeness
    `event CurveFinalized(
      address indexed uniswapPool,
      uint256 indexed lpTokenId
    )`,
    `event ExcessETHRefunded(
      address indexed buyer,
      uint256 refundAmount
    )`
  ];

  const contract = new ethers.Contract(contractAddress, bondingCurveAbi, provider);

  try {
    // Get TokensPurchased events
    console.log('🛒 Fetching TokensPurchased events...');
    const purchaseFilter = contract.filters.TokensPurchased();
    const purchaseEvents = await contract.queryFilter(purchaseFilter, fromBlock, toBlock);

    // Get TokensSold events
    console.log('💰 Fetching TokensSold events...');
    const sellFilter = contract.filters.TokensSold();
    const sellEvents = await contract.queryFilter(sellFilter, fromBlock, toBlock);

    // Combine and sort events by block number
    const allEvents = [...purchaseEvents, ...sellEvents].sort((a, b) => {
      if (a.blockNumber !== b.blockNumber) {
        return a.blockNumber - b.blockNumber;
      }
      return a.transactionIndex - b.transactionIndex;
    });

    console.log(`\n📊 Found ${allEvents.length} total events:`);
    console.log(`  • ${purchaseEvents.length} TokensPurchased events`);
    console.log(`  • ${sellEvents.length} TokensSold events\n`);

    if (allEvents.length === 0) {
      console.log('ℹ️  No events found in the specified block range.');
      return;
    }

    // Display events
    console.log('='.repeat(100));
    console.log('EVENT LOGS');
    console.log('='.repeat(100));

    for (const event of allEvents) {
      const block = await provider.getBlock(event.blockNumber);
      const timestamp = new Date(block.timestamp * 1000).toISOString();
      
      console.log(`\n📅 Block: ${event.blockNumber} | Transaction: ${event.transactionHash}`);
      console.log(`⏰ Timestamp: ${timestamp}`);
      console.log(`🎯 Event: ${event.eventName}`);
      
      if (event.eventName === 'TokensPurchased') {
        const { buyer, ethAmount, tokenAmount, currentPrice, ethReserve, tokenReserve } = event.args;
        console.log(`👤 Buyer: ${buyer}`);
        console.log(`💎 ETH Amount: ${ethers.formatEther(ethAmount)} ETH`);
        console.log(`🪙 Token Amount: ${ethers.formatEther(tokenAmount)} tokens`);
        console.log(`💲 Current Price: ${ethers.formatEther(currentPrice)} ETH per token`);
        console.log(`🏦 ETH Reserve: ${ethers.formatEther(ethReserve)} ETH`);
        console.log(`🏪 Token Reserve: ${ethers.formatEther(tokenReserve)} tokens`);
      } else if (event.eventName === 'TokensSold') {
        const { seller, tokenAmount, ethAmount, fee, currentPrice, ethReserve, tokenReserve } = event.args;
        console.log(`👤 Seller: ${seller}`);
        console.log(`🪙 Token Amount: ${ethers.formatEther(tokenAmount)} tokens`);
        console.log(`💎 ETH Amount: ${ethers.formatEther(ethAmount)} ETH`);
        console.log(`💸 Fee: ${ethers.formatEther(fee)} ETH`);
        console.log(`💲 Current Price: ${ethers.formatEther(currentPrice)} ETH per token`);
        console.log(`🏦 ETH Reserve: ${ethers.formatEther(ethReserve)} ETH`);
        console.log(`🏪 Token Reserve: ${ethers.formatEther(tokenReserve)} tokens`);
      }
      
      console.log('-'.repeat(80));
    }

    // Summary statistics
    if (allEvents.length > 0) {
      console.log('\n📈 SUMMARY STATISTICS');
      console.log('='.repeat(50));
      
      const totalETHPurchased = purchaseEvents.reduce((sum, event) => 
        sum + BigInt(event.args.ethAmount), 0n);
      const totalTokensPurchased = purchaseEvents.reduce((sum, event) => 
        sum + BigInt(event.args.tokenAmount), 0n);
      
      const totalETHSold = sellEvents.reduce((sum, event) => 
        sum + BigInt(event.args.ethAmount), 0n);
      const totalTokensSold = sellEvents.reduce((sum, event) => 
        sum + BigInt(event.args.tokenAmount), 0n);
      const totalFees = sellEvents.reduce((sum, event) => 
        sum + BigInt(event.args.fee), 0n);

      console.log(`💰 Total ETH Purchased: ${ethers.formatEther(totalETHPurchased)} ETH`);
      console.log(`🪙 Total Tokens Purchased: ${ethers.formatEther(totalTokensPurchased)} tokens`);
      console.log(`💎 Total ETH from Sales: ${ethers.formatEther(totalETHSold)} ETH`);
      console.log(`🪙 Total Tokens Sold: ${ethers.formatEther(totalTokensSold)} tokens`);
      console.log(`💸 Total Fees Collected: ${ethers.formatEther(totalFees)} ETH`);
      
      const netETH = totalETHPurchased - totalETHSold;
      const netTokens = totalTokensSold - totalTokensPurchased;
      console.log(`📊 Net ETH Flow: ${ethers.formatEther(netETH)} ETH`);
      console.log(`📊 Net Token Flow: ${ethers.formatEther(netTokens)} tokens`);
    }

  } catch (error) {
    console.error('❌ Error fetching event logs:', error.message);
    
    if (error.message.includes('filter')) {
      console.log('\n💡 Tip: The contract might not have the updated event signatures yet.');
      console.log('   Make sure the contract has been redeployed with the new events.');
    }
    
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('❌ Fatal Error:', err.message);
  process.exit(1);
}); 