"use strict";

function createAuditRepository(mongo) {
  const events = mongo.collection("trial_audit_events");

  return {
    async record({ loanId, actorId, action }) {       // chỉ nhận 3 field này → không lọt token/mật khẩu
      await events.insertOne({ loanId, actorId, action, at: new Date() });   // SERVER đặt thời gian
    },

    async listByLoan(loanId) {
      const docs = await events.find({ loanId }).sort({ at: 1, _id: 1 }).toArray();   // 1 = cũ nhất trước
      return docs.map((doc) => ({
        id: doc._id.toString(),
        loanId: doc.loanId,
        actorId: doc.actorId,
        action: doc.action,
        at: doc.at,
      }));
    },
  };
}

module.exports = { createAuditRepository };