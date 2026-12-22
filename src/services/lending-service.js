"use strict";
const { NotFoundError, ConflictError } = require("../errors");

function createLendingService({ itemRepo, loanRepo, userRepo }) {   // nhận repository từ ngoài vào
  return {
    async listItemsWithAvailability() {
      const items = await itemRepo.listAll();
      const loanCounts = await loanRepo.countByItem();
      return items.map((item) => ({
        id: item.id,
        name: item.name,
        total: item.total,
        available: item.total - (loanCounts.get(item.id) ?? 0),  // item chưa có loan → 0
      }));
    },

    async listUserLoans(userId) {
      const user = await userRepo.findById(userId);          // user không tồn tại → 404
      if (!user) throw new NotFoundError("user", userId);    // (user tồn tại nhưng chưa mượn gì → [] với 200)
      return loanRepo.listByUser(userId);
    },

    async createLoan({ userId, itemId }) {
      const user = await userRepo.findById(userId);          // tham chiếu chéo DB: kiểm tra ở tầng app
      if (!user) throw new NotFoundError("user", userId);

      const item = await itemRepo.findById(itemId);
      if (!item) throw new NotFoundError("item", itemId);

      const activeLoans = await loanRepo.countForItem(itemId);
      if (activeLoans >= item.total) {                       // hết hàng → 409, KHÔNG tạo loan
        throw new ConflictError("itemUnavailable", `Item ${itemId} has no available units`);
      }

      return loanRepo.create({ userId, itemId });
    },

    async getLoanForUser(loanId, requesterId) {
      const loan = await loanRepo.findById(loanId);
      if (!loan || loan.userId !==requesterId) {
        throw new NotFoundError("loan", loanId);
      }
      return loan;
    }
  };
}

module.exports = { createLendingService };