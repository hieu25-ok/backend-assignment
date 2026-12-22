"use strict";
const { createLendingService } = require("../src/services/lending-service");
const { NotFoundError } = require("../src/errors");

// Tạo bộ repository GIẢ. Mặc định: Alice tồn tại, Projector có 1 cái, chưa ai mượn.
function createFakeRepos({
  user = { id: 1, display_name: "Alice" },
  item = { id: 1, name: "Projector", total: 1 },
  activeLoans = 0,
} = {}) {
  return {
    userRepo: { findById: jest.fn().mockResolvedValue(user) },   // jest.fn() = hàm giả, GHI LẠI mọi lần bị gọi
    itemRepo: { findById: jest.fn().mockResolvedValue(item) },   // mockResolvedValue = trả về Promise chứa giá trị này
    loanRepo: {
      countForItem: jest.fn().mockResolvedValue(activeLoans),
      create: jest.fn().mockResolvedValue({
        id: "loan-1", userId: 1, itemId: 1, createdAt: new Date("2026-01-01T00:00:00Z"),
      }),
    },
  };
}

describe("lendingService.createLoan", () => {
  test("does not create a loan when availability is zero", async () => {
    // Arrange: total = 1, đã có 1 loan → hết hàng
    const repos = createFakeRepos({ activeLoans: 1 });
    const service = createLendingService(repos);

    // Act + Assert: phải bị từ chối với 409...
    await expect(service.createLoan({ userId: 1, itemId: 1 }))
      .rejects.toMatchObject({ status: 409, code: "itemUnavailable" });
    // ...và QUAN TRỌNG NHẤT: không được ghi loan nào
    expect(repos.loanRepo.create).not.toHaveBeenCalled();
  });

  test("creates a loan when a unit is available", async () => {
    const repos = createFakeRepos({ activeLoans: 0 });
    const service = createLendingService(repos);

    const loan = await service.createLoan({ userId: 1, itemId: 1 });

    expect(loan.id).toBe("loan-1");
    expect(repos.loanRepo.create).toHaveBeenCalledWith({ userId: 1, itemId: 1 });
  });

  test("rejects an unknown user and creates nothing", async () => {
    const repos = createFakeRepos({ user: null });     // findById trả null = user không tồn tại
    const service = createLendingService(repos);

    await expect(service.createLoan({ userId: 99, itemId: 1 }))
      .rejects.toBeInstanceOf(NotFoundError);
    expect(repos.loanRepo.create).not.toHaveBeenCalled();
  });
});
describe("lendingService.getLoanForUser", () => {
  const alicesLoan = { id: "a".repeat(24), userId: 1, itemId: 2, createdAt: new Date() };

  function serviceWith(loan) {                           // service chỉ cần loanRepo cho hàm này
    return createLendingService({ loanRepo: { findById: jest.fn().mockResolvedValue(loan) } });
  }

  test("returns the loan to its owner", async () => {
    await expect(serviceWith(alicesLoan).getLoanForUser(alicesLoan.id, 1)).resolves.toEqual(alicesLoan);
  });

  test("a foreign loan and a missing loan give the same 404", async () => {
    const foreignErr = await serviceWith(alicesLoan).getLoanForUser(alicesLoan.id, 2).catch((e) => e);  // Bob xem loan của Alice
    const missingErr = await serviceWith(null).getLoanForUser(alicesLoan.id, 2).catch((e) => e);        // loan không tồn tại
    expect(foreignErr).toMatchObject({ status: 404, code: "loanNotFound" });
    expect(foreignErr.code).toBe(missingErr.code);         // KHÔNG phân biệt được
    expect(foreignErr.message).toBe(missingErr.message);
  });
});