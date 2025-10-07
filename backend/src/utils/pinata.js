const axios = require('axios');
require('dotenv').config();

const JWT = process.env.PINATA_JWT_SECRET;
if (!JWT) {
    console.error("Pinata JWT is not set in the environment variables.");
}

/**
 * Uploads a JSON object to Pinata.
 * @param {object} jsonBody The JSON object to upload.
 * @returns {Promise<string>} The IPFS hash of the uploaded file.
 */
const pinJSONToIPFS = async (jsonBody) => {
    if (!JWT) {
        throw new Error('Pinata JWT secret is not configured in .env file.');
    }

    try {
        const response = await axios.post("https://api.pinata.cloud/pinning/pinJSONToIPFS", jsonBody, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${JWT}`
            }
        });
        return `ipfs://${response.data.IpfsHash}`;
    } catch (error) {
        console.error("Error pinning JSON to IPFS:", error.response ? error.response.data : error.message);
        throw new Error("Failed to pin JSON to IPFS.");
    }
};

module.exports = { pinJSONToIPFS }; 