const mongoose = require('mongoose');
const config = require('./config');

async function connect() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
  console.log('MongoDB connected');
}

module.exports = { connect, mongoose };
