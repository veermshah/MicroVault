const assert = require("assert");
const { ethers } = require("hardhat");

const eth = (n) => ethers.parseEther(n);

describe("p2pSmartContract", () => {
  let vault, borrower, lender, other;

  // Loan 1 is under test. Loan 2 belongs to someone else, and its 15 ETH collateral must stay put.
  beforeEach(async () => {
    [, borrower, lender, other] = await ethers.getSigners();
    vault = await ethers.deployContract("p2pSmartContract", [eth("10"), 2, 5, 1, 80]);
    await vault.connect(borrower).requestLoan(eth("1"), 5, 1000, eth("1.5"), { value: eth("1.5") });
    await vault.connect(other).requestLoan(eth("10"), 5, 1000, eth("15"), { value: eth("15") });
    await vault.connect(lender).fundLoan(1, { value: eth("1") });
  });

  const held = () => ethers.provider.getBalance(vault.target);
  const refund = () => vault.connect(lender).fundLoan(1, { value: eth("1") });

  it("returns the collateral on repayment and never reopens the loan", async () => {
    await vault.connect(borrower).repayLoan(1, { value: eth("1.05") });
    assert.equal(await held(), eth("15"));
    await assert.rejects(refund(), /Loan is already funded/);
    assert.equal((await vault.loans(1)).collateral, 0n);
    assert.equal(await held(), eth("15"));
  });

  it("pays the lender on default and never reopens the loan", async () => {
    await ethers.provider.send("evm_increaseTime", [501]);
    await vault.checkMidpoint(1);
    assert.equal(await held(), eth("15"));
    await assert.rejects(refund(), /Loan is already funded/);
    assert.equal((await vault.loans(1)).collateral, 0n);
  });
});
