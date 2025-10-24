/** @format */

import { describe, it, expect, beforeEach } from "vitest";
import { buffCV, stringAsciiCV, uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_DATA_HASH = 101;
const ERR_INVALID_TRIAL_ID = 102;
const ERR_INVALID_METADATA = 103;
const ERR_INVALID_DATA_TYPE = 111;
const ERR_INVALID_ANONYMIZATION_LEVEL = 113;
const ERR_INVALID_EXPIRY = 117;
const ERR_DATA_ALREADY_EXISTS = 105;
const ERR_DATA_NOT_FOUND = 106;
const ERR_CONSENT_NOT_GRANTED = 107;
const ERR_INTEGRITY_VERIFICATION_FAILED = 109;
const ERR_MAX_SUBMISSIONS_EXCEEDED = 112;
const ERR_REWARD_CONTRACT_NOT_SET = 114;
const ERR_CONSENT_CONTRACT_NOT_SET = 115;
const ERR_VERIFIER_CONTRACT_NOT_SET = 116;
const ERR_EXPIRED_DATA = 118;
const ERR_PAUSED = 120;

interface Submission {
  dataHash: Uint8Array;
  trialId: number;
  metadata: string;
  timestamp: number;
  submitter: string;
  dataType: string;
  anonymizationLevel: number;
  expiry: number;
  status: boolean;
}

interface SubmissionReward {
  rewardAmount: number;
  rewardedAt: number;
  recipient: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class DataSubmissionMock {
  state: {
    nextSubmissionId: number;
    maxSubmissions: number;
    submissionFee: number;
    rewardContract: string | null;
    consentContract: string | null;
    verifierContract: string | null;
    paused: boolean;
    baseReward: number;
    submissions: Map<number, Submission>;
    submissionRewards: Map<number, SubmissionReward>;
    submissionsByHash: Map<string, number>;
  } = {
    nextSubmissionId: 0,
    maxSubmissions: 100000,
    submissionFee: 100,
    rewardContract: null,
    consentContract: null,
    verifierContract: null,
    paused: false,
    baseReward: 50,
    submissions: new Map(),
    submissionRewards: new Map(),
    submissionsByHash: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string }> = [];
  contractCalls: Map<string, any> = new Map();

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextSubmissionId: 0,
      maxSubmissions: 100000,
      submissionFee: 100,
      rewardContract: null,
      consentContract: null,
      verifierContract: null,
      paused: false,
      baseReward: 50,
      submissions: new Map(),
      submissionRewards: new Map(),
      submissionsByHash: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
    this.contractCalls = new Map();
  }

  setRewardContract(contract: string): Result<boolean> {
    if (this.caller !== "ST1TEST")
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.rewardContract = contract;
    return { ok: true, value: true };
  }

  setConsentContract(contract: string): Result<boolean> {
    if (this.caller !== "ST1TEST")
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.consentContract = contract;
    return { ok: true, value: true };
  }

  setVerifierContract(contract: string): Result<boolean> {
    if (this.caller !== "ST1TEST")
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.verifierContract = contract;
    return { ok: true, value: true };
  }

  setPaused(newPaused: boolean): Result<boolean> {
    if (this.caller !== "ST1TEST")
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.paused = newPaused;
    return { ok: true, value: true };
  }

  setBaseReward(newReward: number): Result<boolean> {
    if (this.caller !== "ST1TEST")
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newReward <= 0) return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.baseReward = newReward;
    return { ok: true, value: true };
  }

  submitData(
    dataHash: Uint8Array,
    trialId: number,
    metadata: string,
    dataType: string,
    anonymizationLevel: number,
    expiry: number
  ): Result<number> {
    if (this.state.paused) return { ok: false, value: ERR_PAUSED };
    if (this.state.nextSubmissionId >= this.state.maxSubmissions)
      return { ok: false, value: ERR_MAX_SUBMISSIONS_EXCEEDED };
    if (dataHash.length !== 32)
      return { ok: false, value: ERR_INVALID_DATA_HASH };
    if (trialId <= 0) return { ok: false, value: ERR_INVALID_TRIAL_ID };
    if (metadata.length > 256)
      return { ok: false, value: ERR_INVALID_METADATA };
    if (!["patient-data", "trial-results", "adverse-events"].includes(dataType))
      return { ok: false, value: ERR_INVALID_DATA_TYPE };
    if (anonymizationLevel < 1 || anonymizationLevel > 5)
      return { ok: false, value: ERR_INVALID_ANONYMIZATION_LEVEL };
    if (expiry <= this.blockHeight)
      return { ok: false, value: ERR_INVALID_EXPIRY };
    const hashKey = dataHash.toString();
    if (this.state.submissionsByHash.has(hashKey))
      return { ok: false, value: ERR_DATA_ALREADY_EXISTS };
    if (!this.state.consentContract)
      return { ok: false, value: ERR_CONSENT_CONTRACT_NOT_SET };
    this.contractCalls.set("consent", { hasConsent: true });
    if (!this.contractCalls.get("consent").hasConsent)
      return { ok: false, value: ERR_CONSENT_NOT_GRANTED };
    if (!this.state.verifierContract)
      return { ok: false, value: ERR_VERIFIER_CONTRACT_NOT_SET };
    this.contractCalls.set("verifier", { verified: true });
    if (!this.contractCalls.get("verifier").verified)
      return { ok: false, value: ERR_INTEGRITY_VERIFICATION_FAILED };
    if (!this.state.rewardContract)
      return { ok: false, value: ERR_REWARD_CONTRACT_NOT_SET };
    this.stxTransfers.push({
      amount: this.state.submissionFee,
      from: this.caller,
      to: "contract",
    });

    const id = this.state.nextSubmissionId;
    const submission: Submission = {
      dataHash,
      trialId,
      metadata,
      timestamp: this.blockHeight,
      submitter: this.caller,
      dataType,
      anonymizationLevel,
      expiry,
      status: true,
    };
    this.state.submissions.set(id, submission);
    this.state.submissionsByHash.set(hashKey, id);
    const rewardAmount = this.state.baseReward + anonymizationLevel * 10;
    this.contractCalls.set("reward", { transferred: true });
    this.state.submissionRewards.set(id, {
      rewardAmount,
      rewardedAt: this.blockHeight,
      recipient: this.caller,
    });
    this.state.nextSubmissionId++;
    return { ok: true, value: id };
  }

  getSubmission(id: number): Submission | null {
    return this.state.submissions.get(id) || null;
  }

  updateSubmissionStatus(id: number, newStatus: boolean): Result<boolean> {
    const sub = this.state.submissions.get(id);
    if (!sub) return { ok: false, value: ERR_DATA_NOT_FOUND };
    if (sub.submitter !== this.caller)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (this.blockHeight >= sub.expiry)
      return { ok: false, value: ERR_EXPIRED_DATA };
    const updated: Submission = { ...sub, status: newStatus };
    this.state.submissions.set(id, updated);
    return { ok: true, value: true };
  }

  getSubmissionCount(): Result<number> {
    return { ok: true, value: this.state.nextSubmissionId };
  }

  checkDataExistence(hash: Uint8Array): Result<boolean> {
    return {
      ok: true,
      value: this.state.submissionsByHash.has(hash.toString()),
    };
  }
}

describe("DataSubmission", () => {
  let contract: DataSubmissionMock;

  beforeEach(() => {
    contract = new DataSubmissionMock();
    contract.reset();
  });

  it("submits data successfully", () => {
    contract.setConsentContract("ST2CONSENT");
    contract.setVerifierContract("ST3VERIFIER");
    contract.setRewardContract("ST4REWARD");
    const dataHash = new Uint8Array(32).fill(1);
    const result = contract.submitData(
      dataHash,
      1,
      "meta",
      "patient-data",
      3,
      100
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const sub = contract.getSubmission(0);
    expect(sub?.dataHash).toEqual(dataHash);
    expect(sub?.trialId).toBe(1);
    expect(sub?.metadata).toBe("meta");
    expect(sub?.dataType).toBe("patient-data");
    expect(sub?.anonymizationLevel).toBe(3);
    expect(sub?.expiry).toBe(100);
    expect(contract.stxTransfers).toEqual([
      { amount: 100, from: "ST1TEST", to: "contract" },
    ]);
    const reward = contract.state.submissionRewards.get(0);
    expect(reward?.rewardAmount).toBe(80);
  });

  it("rejects duplicate data hash", () => {
    contract.setConsentContract("ST2CONSENT");
    contract.setVerifierContract("ST3VERIFIER");
    contract.setRewardContract("ST4REWARD");
    const dataHash = new Uint8Array(32).fill(1);
    contract.submitData(dataHash, 1, "meta", "patient-data", 3, 100);
    const result = contract.submitData(
      dataHash,
      2,
      "meta2",
      "trial-results",
      4,
      200
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_DATA_ALREADY_EXISTS);
  });

  it("rejects without consent contract", () => {
    contract.setVerifierContract("ST3VERIFIER");
    contract.setRewardContract("ST4REWARD");
    const dataHash = new Uint8Array(32).fill(1);
    const result = contract.submitData(
      dataHash,
      1,
      "meta",
      "patient-data",
      3,
      100
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_CONSENT_CONTRACT_NOT_SET);
  });

  it("rejects invalid data hash", () => {
    contract.setConsentContract("ST2CONSENT");
    contract.setVerifierContract("ST3VERIFIER");
    contract.setRewardContract("ST4REWARD");
    const dataHash = new Uint8Array(31).fill(1);
    const result = contract.submitData(
      dataHash,
      1,
      "meta",
      "patient-data",
      3,
      100
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DATA_HASH);
  });

  it("rejects invalid trial id", () => {
    contract.setConsentContract("ST2CONSENT");
    contract.setVerifierContract("ST3VERIFIER");
    contract.setRewardContract("ST4REWARD");
    const dataHash = new Uint8Array(32).fill(1);
    const result = contract.submitData(
      dataHash,
      0,
      "meta",
      "patient-data",
      3,
      100
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_TRIAL_ID);
  });

  it("rejects invalid data type", () => {
    contract.setConsentContract("ST2CONSENT");
    contract.setVerifierContract("ST3VERIFIER");
    contract.setRewardContract("ST4REWARD");
    const dataHash = new Uint8Array(32).fill(1);
    const result = contract.submitData(dataHash, 1, "meta", "invalid", 3, 100);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DATA_TYPE);
  });

  it("updates submission status successfully", () => {
    contract.setConsentContract("ST2CONSENT");
    contract.setVerifierContract("ST3VERIFIER");
    contract.setRewardContract("ST4REWARD");
    const dataHash = new Uint8Array(32).fill(1);
    contract.submitData(dataHash, 1, "meta", "patient-data", 3, 100);
    const result = contract.updateSubmissionStatus(0, false);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const sub = contract.getSubmission(0);
    expect(sub?.status).toBe(false);
  });

  it("rejects update for non-existent submission", () => {
    const result = contract.updateSubmissionStatus(99, false);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_DATA_NOT_FOUND);
  });

  it("rejects update by non-submitter", () => {
    contract.setConsentContract("ST2CONSENT");
    contract.setVerifierContract("ST3VERIFIER");
    contract.setRewardContract("ST4REWARD");
    const dataHash = new Uint8Array(32).fill(1);
    contract.submitData(dataHash, 1, "meta", "patient-data", 3, 100);
    contract.caller = "ST3FAKE";
    const result = contract.updateSubmissionStatus(0, false);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects update for expired data", () => {
    contract.setConsentContract("ST2CONSENT");
    contract.setVerifierContract("ST3VERIFIER");
    contract.setRewardContract("ST4REWARD");
    const dataHash = new Uint8Array(32).fill(1);
    contract.submitData(dataHash, 1, "meta", "patient-data", 3, 100);
    contract.blockHeight = 101;
    const result = contract.updateSubmissionStatus(0, false);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_EXPIRED_DATA);
  });

  it("sets base reward successfully", () => {
    const result = contract.setBaseReward(100);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.baseReward).toBe(100);
  });

  it("rejects invalid base reward", () => {
    const result = contract.setBaseReward(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("returns correct submission count", () => {
    contract.setConsentContract("ST2CONSENT");
    contract.setVerifierContract("ST3VERIFIER");
    contract.setRewardContract("ST4REWARD");
    const dataHash1 = new Uint8Array(32).fill(1);
    const dataHash2 = new Uint8Array(32).fill(2);
    contract.submitData(dataHash1, 1, "meta1", "patient-data", 3, 100);
    contract.submitData(dataHash2, 2, "meta2", "trial-results", 4, 200);
    const result = contract.getSubmissionCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("checks data existence correctly", () => {
    contract.setConsentContract("ST2CONSENT");
    contract.setVerifierContract("ST3VERIFIER");
    contract.setRewardContract("ST4REWARD");
    const dataHash = new Uint8Array(32).fill(1);
    contract.submitData(dataHash, 1, "meta", "patient-data", 3, 100);
    const result = contract.checkDataExistence(dataHash);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const fakeHash = new Uint8Array(32).fill(3);
    const result2 = contract.checkDataExistence(fakeHash);
    expect(result2.ok).toBe(true);
    expect(result2.value).toBe(false);
  });

  it("parses data parameters with Clarity types", () => {
    const dtype = stringAsciiCV("patient-data");
    const trialId = uintCV(1);
    const anonLevel = uintCV(3);
    expect(dtype.value).toBe("patient-data");
    expect(trialId.value).toEqual(BigInt(1));
    expect(anonLevel.value).toEqual(BigInt(3));
  });

  it("rejects submission when paused", () => {
    contract.setPaused(true);
    const dataHash = new Uint8Array(32).fill(1);
    const result = contract.submitData(
      dataHash,
      1,
      "meta",
      "patient-data",
      3,
      100
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_PAUSED);
  });

  it("rejects submission with max exceeded", () => {
    contract.setConsentContract("ST2CONSENT");
    contract.setVerifierContract("ST3VERIFIER");
    contract.setRewardContract("ST4REWARD");
    contract.state.maxSubmissions = 1;
    const dataHash1 = new Uint8Array(32).fill(1);
    contract.submitData(dataHash1, 1, "meta1", "patient-data", 3, 100);
    const dataHash2 = new Uint8Array(32).fill(2);
    const result = contract.submitData(
      dataHash2,
      2,
      "meta2",
      "trial-results",
      4,
      200
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_SUBMISSIONS_EXCEEDED);
  });
});
