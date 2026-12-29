// Adds sample campaigns if none exist. Edit them later via the admin API (see README).
const { connect, mongoose } = require('./db');
const Campaign = require('./models/Campaign');

(async () => {
  await connect();
  if (await Campaign.countDocuments()) {
    console.log('Campaigns already exist, nothing to seed.');
  } else {
    await Campaign.insertMany([
      { title: 'Meals for the Hungry', slug: 'meals-for-the-hungry', goalAmount: 200000, raisedAmount: 0,
        description: 'Fresh, nutritious meals served daily to people who would otherwise go without. ₹50 feeds one person.' },
      { title: 'Community Kitchen', slug: 'community-kitchen', goalAmount: 500000, raisedAmount: 0,
        description: 'Set up and run a community kitchen with equipment, cooking staff and utilities for a full year.' },
      { title: 'Ration Kits for Families', slug: 'ration-kits-for-families', goalAmount: 300000, raisedAmount: 0,
        description: 'Monthly dry ration kits (grains, pulses, oil) for families in need. ₹800 supports one family for a month.' }
    ]);
    console.log('Seeded 3 sample campaigns.');
  }
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
