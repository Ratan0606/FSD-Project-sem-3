const Donation = require('../models/Donation');
const Donor = require('../models/Donor');
const Campaign = require('../models/Campaign');

// Idempotent: the status filter means only the first caller (browser verify or webhook,
// whichever arrives first) flips the donation and updates totals; later calls are no-ops.
async function markPaid(donationId, paymentId) {
  const stamp = String(donationId).slice(-6).toUpperCase();
  const receiptNo = `PFESD-${new Date().getFullYear()}-${stamp}`;
  const donation = await Donation.findOneAndUpdate(
    { _id: donationId, status: { $ne: 'paid' } },
    { $set: { status: 'paid', paymentId: paymentId || '', paidAt: new Date(), receiptNo } },
    { new: true }
  );
  if (!donation) return Donation.findById(donationId);

  await Donor.updateOne({ _id: donation.donor }, { $inc: { totalDonated: donation.amount, donationCount: 1 } });
  if (donation.campaign) {
    await Campaign.updateOne({ _id: donation.campaign }, { $inc: { raisedAmount: donation.amount } });
  }
  return donation;
}

module.exports = { markPaid };
