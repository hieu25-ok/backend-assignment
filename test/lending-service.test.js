"use strict";
const { createLendingService } = require("../src/services/lending-service");
const { NotFoundError } = require("../src/errors");

const newLoan = { id: "loan-1", userId: 1, itemId: 1, status: "active", createdAt: new Date() };

// Tạo bộ repository GIẢ. Mặc định: Alice tồn tại, Projector có 1 cái, chưa ai mượn.
function createFakeRepos({
  user = { id: 1, display_name: "Alice" },
  item = { id: 1, name: "Projector", total: 1, active_loans: 0 },
  loan = newLoan,
} = {}) {
  return {
    userRepo: { findById: jest.fn().mockResolvedValue(user) },   // jest.fn() = hàm giả, GHI LẠI mọi lần bị gọi
    itemRepo: { findById: jest.fn().mockResolvedValue(item) },   // mockResolvedValue = trả về Promise chứa giá trị này
    loanRepo: { createIfAvailable: jest.fn().mockResolvedValue(loan) },
    auditRepo: { record: jest.fn().mockResolvedValue() },
  };
}

describe("lendingService.createLoan", () => {
  test("rejects with 409 when no unit could be reserved", async () => {
    const service = createLendingService(createFakeRepos({ loan: null }));
    await expect(service.createLoan({ userId: 1, itemId: 1 }))
      .rejects.toMatchObject({ status: 409, code: "itemUnavailable" });
  });

  test("returns the loan when a unit was reserved", async () => {
    const repos = createFakeRepos();
    const service = createLendingService(repos);
    await expect(service.createLoan({ userId: 1, itemId: 1 })).resolves.toEqual(newLoan);
    expect(repos.loanRepo.createIfAvailable).toHaveBeenCalledWith({ userId: 1, itemId: 1 });
  });

  test("rejects an unknown user and reserves nothing", async () => {
    const repos = createFakeRepos({ user: null });
    const service = createLendingService(repos);
    await expect(service.createLoan({ userId: 99, itemId: 1 })).rejects.toBeInstanceOf(NotFoundError);
    expect(repos.loanRepo.createIfAvailable).not.toHaveBeenCalled();
  });

  test("rejects an unknown item and reserves nothing", async () => {
    const repos = createFakeRepos({ item: null });
    const service = createLendingService(repos);
    await expect(service.createLoan({ userId: 1, itemId: 99 }))
      .rejects.toMatchObject({ status: 404, code: "itemNotFound" });
    expect(repos.loanRepo.createIfAvailable).not.toHaveBeenCalled();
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

describe("lendingService.listItemsWithAvailability", () => {
  test("calculates available units from total and active loans", async () => {
    const itemRepo = {
      listAll: jest.fn().mockResolvedValue([{ id: 2, name: "Laptop", total: 3, active_loans: 1 }]),
    };
    const service = createLendingService({ itemRepo, loanRepo: {} });   // loanRepo rỗng: hàm này không được cần tới nó

    await expect(service.listItemsWithAvailability())
      .resolves.toEqual([{ id: 2, name: "Laptop", total: 3, available: 2 }]);
  });
});

describe("lendingService.returnLoan", () => {
  const activeLoan = { id: "loan-1", userId: 1, itemId: 1, status: "active" };
  const returnedLoan = { ...activeLoan, status: "returned" };

  function createLoanRepo({ found = activeLoan, returned = returnedLoan } = {}) {
    return {
      findById: jest.fn().mockResolvedValue(found),
      returnIfActive: jest.fn().mockResolvedValue(returned),
    };
  }

  test("returns the owner's active loan", async () => {
    const service = createLendingService({ loanRepo: createLoanRepo(), auditRepo: { record: jest.fn() } });
    await expect(service.returnLoan("loan-1", 1)).resolves.toEqual(returnedLoan);
  });

  test("rejects a second return with 409", async () => {
    const service = createLendingService({ loanRepo: createLoanRepo({ returned: null }) });
    await expect(service.returnLoan("loan-1", 1))
      .rejects.toMatchObject({ status: 409, code: "loanAlreadyReturned" });
  });

  test("rejects a foreign loan with 404 and changes nothing", async () => {
    const loanRepo = createLoanRepo();
    const service = createLendingService({ loanRepo });
    await expect(service.returnLoan("loan-1", 2)).rejects.toMatchObject({ status: 404, code: "loanNotFound" });
    expect(loanRepo.returnIfActive).not.toHaveBeenCalled();
  });
});

describe("audit events", () => {
  test("records who created which loan", async () => {
    const repos = createFakeRepos();
    await createLendingService(repos).createLoan({ userId: 1, itemId: 1 });
    expect(repos.auditRepo.record).toHaveBeenCalledWith({ loanId: "loan-1", actorId: 1, action: "loan.created" });
  });

  test("records nothing when no loan was created", async () => {
    const repos = createFakeRepos({ loan: null });
    await createLendingService(repos).createLoan({ userId: 1, itemId: 1 }).catch(() => { });
    expect(repos.auditRepo.record).not.toHaveBeenCalled();
  });

  test("still returns the loan when the audit write fails", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => { });   // chặn log cho gọn màn hình
    const repos = createFakeRepos();
    repos.auditRepo.record.mockRejectedValue(new Error("MongoDB is down"));

    await expect(createLendingService(repos).createLoan({ userId: 1, itemId: 1 })).resolves.toEqual(newLoan);
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  test("hides the audit of a foreign loan behind the same 404", async () => {
    const auditRepo = { listByLoan: jest.fn() };
    const loanRepo = { findById: jest.fn().mockResolvedValue(newLoan) };
    const service = createLendingService({ loanRepo, auditRepo });
    await expect(service.listLoanAudit("loan-1", 2)).rejects.toMatchObject({ status: 404, code: "loanNotFound" });
    expect(auditRepo.listByLoan).not.toHaveBeenCalled();
  });
});

describe("lendingService.updateItem", () => {
  const laptop = { id: 2, name: "Laptop", total: 3, active_loans: 2 };

  function createItemRepo({ found = laptop, updated } = {}) {
    return {
      findById: jest.fn().mockResolvedValue(found),
      updateIfAllowed: jest.fn().mockResolvedValue(updated),
    };
  }

  test("returns the updated item with its availability", async () => {
    const itemRepo = createItemRepo({ updated: { ...laptop, total: 5 } });
    await expect(createLendingService({ itemRepo }).updateItem(2, { total: 5 }))
      .resolves.toEqual({ id: 2, name: "Laptop", total: 5, available: 3 });
  });

  test("rejects a total below the active loans with 409", async () => {
    const itemRepo = createItemRepo({ updated: null });
    await expect(createLendingService({ itemRepo }).updateItem(2, { total: 1 }))
      .rejects.toMatchObject({ status: 409, code: "totalBelowActiveLoans" });
  });

  test("rejects an unknown item with 404 and updates nothing", async () => {
    const itemRepo = createItemRepo({ found: null });
    await expect(createLendingService({ itemRepo }).updateItem(99, { total: 1 }))
      .rejects.toMatchObject({ status: 404, code: "itemNotFound" });
    expect(itemRepo.updateIfAllowed).not.toHaveBeenCalled();
  });
});