require('dotenv').config();
const express = require('express');
const os = require('os');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, GetCommand } = require('@aws-sdk/lib-dynamodb');

const app = express();
app.use(express.json());
app.use(express.static('public'));

const PORT = process.env.PORT;
const TABLE_NAME = process.env.DYNAMODB_TABLE;
const USE_LOCAL_DB = process.env.USE_LOCAL_DB === 'true';

// AWS DynamoDB Client (Uses EC2 IAM Role automatically on AWS)
const ddbClient = new DynamoDBClient({ region: process.env.AWS_REGION || 'ap-south-1' });
const docClient = DynamoDBDocumentClient.from(ddbClient);

// Local fallback store for testing before AWS deployment
const localStore = new Map();

// Server-side Pricing Engine (Prevents client-side price manipulation)
const BASE_FARES = {
  'City-Express': 50,
  'Airport-Shuttle': 150,
  'Metro-Feeder': 30,
  'Intercity-Direct': 250
};

const DURATION_MULTIPLIERS = {
  'Daily': 1,
  'Weekly': 6,    // 1 day free
  'Monthly': 24   // 6 days free
};

function calculateFare(route, passType) {
  const base = BASE_FARES[route];
  const mult = DURATION_MULTIPLIERS[passType];
  if (!base || !mult) return null;
  return base * mult;
}

// Health check endpoint for AWS Application Load Balancer
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'healthy', server: os.hostname() });
});

// Server info endpoint (Great for demonstrating Load Balancing in your video)
app.get('/api/server-info', (req, res) => {
  res.json({ hostname: os.hostname(), mode: USE_LOCAL_DB ? 'Local Memory' : 'AWS DynamoDB' });
});

// Book a new Bus Pass
app.post('/api/passes', async (req, res) => {
  try {
    const { passengerName, email, route, passType } = req.body;
    if (!passengerName || !email || !route || !passType) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    const fare = calculateFare(route, passType);
    if (fare === null) {
      return res.status(400).json({ error: 'Invalid route or pass type.' });
    }

    const passId = `BP-${uuidv4().slice(0, 8).toUpperCase()}`;
    const issuedAt = new Date().toISOString();
    const signature = crypto
      .createHash('sha256')
      .update(`${passId}:${email}:${fare}`)
      .digest('hex')
      .slice(0, 12);

    const passData = {
      passId,
      passengerName,
      email,
      route,
      passType,
      fare,
      status: 'ACTIVE',
      signature,
      issuedAt,
      servedBy: os.hostname()
    };

    if (USE_LOCAL_DB) {
      localStore.set(passId, passData);
    } else {
      await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: passData }));
    }

    const qrCodeDataUrl = await QRCode.toDataURL(
      JSON.stringify({ passId, signature, route, passType })
    );

    res.status(201).json({ pass: passData, qrCode: qrCodeDataUrl });
  } catch (err) {
    console.error('Booking Error:', err);
    res.status(500).json({ error: 'Failed to issue bus pass.' });
  }
});

// Verify an existing Bus Pass (Prevents ticket theft/fraud)
app.get('/api/passes/:passId', async (req, res) => {
  try {
    const { passId } = req.params;
    let passData;

    if (USE_LOCAL_DB) {
      passData = localStore.get(passId);
    } else {
      const result = await docClient.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { passId } })
      );
      passData = result.Item;
    }

    if (!passData) {
      return res.status(404).json({ error: 'Pass not found or invalid.' });
    }

    res.json({ pass: passData, verifiedBy: os.hostname() });
  } catch (err) {
    console.error('Verification Error:', err);
    res.status(500).json({ error: 'Failed to verify bus pass.' });
  }
});

app.listen(PORT, () => {
  console.log(`Bus Pass Server running on port ${PORT} (Host: ${os.hostname()})`);
});