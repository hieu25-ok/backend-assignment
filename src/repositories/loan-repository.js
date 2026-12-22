"use strict";
const { ObjectId } = require("mongodb");

function toLoan(doc) {                   // đổi document MongoDB → object trả cho API
  return {
    id: doc._id.toString(),              // ObjectId → chuỗi
    userId: doc.userId,
    itemId: doc.itemId,
    createdAt: doc.createdAt,
  };
}

function createLoanRepository(mongo) {
  const loans = mongo.collection("trial_loans");

  return {
    async countByItem() {
      const result = await loans
        .aggregate([{ $group: { _id: "$itemId", count: { $sum: 1 } } }])  // gom theo itemId, đếm
        .toArray();                             // → [{ _id: 2, count: 1 }, ...]
      return new Map(result.map((r) => [r._id, r.count]));               // → Map { 2 => 1 }
    },

    async countForItem(itemId) {
      return loans.countDocuments({ itemId });          // số loan của 1 item
    },

    async findById(id) {
      const doc = await loans.findOne({_id: new ObjectId(id) });
      return doc ? toLoan(doc) : null;
    },

    async listByUser(userId) {
      const docs = await loans.find({ userId }).sort({ createdAt: -1 }).toArray();  // mới nhất trước
      return docs.map(toLoan);
    },

    async create({ userId, itemId }) {
      const doc = { userId, itemId, createdAt: new Date() };   // SERVER đặt thời gian
      const result = await loans.insertOne(doc);               // MongoDB tự sinh _id
      return toLoan({ _id: result.insertedId, ...doc });
    },
  };
}

module.exports = { createLoanRepository };