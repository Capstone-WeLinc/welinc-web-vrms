import { describe, expect, it } from "vitest";
import {
  applyDriverPrefill,
  createInitialFormState,
  driverMarks,
} from "./logic";
import type { LastDriverAnswer } from "./types";

// covers: spec 0052 AC-42, AC-43

const now = new Date("2026-12-16T02:00:00Z");
const trip = {
  driverId: "d1",
  name: "Juan",
  licenseNumber: "A01-23-456789",
  endedAt: "2026-12-14T02:00:00Z",
  bookingNumber: "BN-1",
};
const ticket = {
  driverId: "d2",
  name: "Maria",
  licenseNumber: "B02-24-111111",
  at: "2026-11-02T02:00:00Z",
  repairNumber: "REP-1",
};
const answer = (over: Partial<LastDriverAnswer>): LastDriverAnswer => ({
  bms: "OK",
  lastTrip: trip,
  lastTicket: ticket,
  prefill: "LAST_TRIP",
  ...over,
});

describe("applyDriverPrefill (AC-42)", () => {
  const empty = createInitialFormState("g1");

  it("picks the matched trip driver, or the last ticket driver", () => {
    expect(applyDriverPrefill(empty, answer({}))).toMatchObject({
      driverId: "d1",
      driverLabel: "Juan",
    });
    expect(
      applyDriverPrefill(empty, answer({ prefill: "LAST_TICKET" })),
    ).toMatchObject({ driverId: "d2" });
  });

  it("opens Add new driver for an unmatched BMS driver, license empty when BMS has none", () => {
    const out = applyDriverPrefill(
      empty,
      answer({ lastTrip: { ...trip, driverId: null, licenseNumber: null } }),
    );
    expect(out).toMatchObject({
      addingDriver: true,
      newDriverName: "Juan",
      newDriverLicense: "",
      fromBmsTrip: "BN-1",
    });
  });

  it("never overwrites a choice or a touched driver", () => {
    const picked = { ...empty, driverId: "d9", driverLabel: "Other" };
    expect(applyDriverPrefill(picked, answer({}))).toBe(picked);
    const touched = { ...empty, driverTouched: true };
    expect(applyDriverPrefill(touched, answer({}))).toBe(touched);
  });

  it("does nothing with no candidate", () => {
    expect(
      applyDriverPrefill(
        empty,
        answer({ prefill: null, lastTrip: null, lastTicket: null }),
      ),
    ).toBe(empty);
  });
});

describe("driverMarks (AC-43)", () => {
  it("marks two people each, and one person only by the newer", () => {
    const two = driverMarks(answer({}), now);
    expect(two.get("d1")).toBe("last trip, Dec 14");
    expect(two.get("d2")).toBe("drove it last, repair Nov 2");
    const same = driverMarks(
      answer({ lastTicket: { ...ticket, driverId: "d1" } }),
      now,
    );
    expect([...same.keys()]).toEqual(["d1"]);
    expect(same.get("d1")).toBe("last trip, Dec 14");
  });

  it("adds the year when it is not this year", () => {
    expect(
      driverMarks(
        answer({
          lastTrip: null,
          prefill: "LAST_TICKET",
          lastTicket: { ...ticket, at: "2025-11-02T02:00:00Z" },
        }),
        now,
      ).get("d2"),
    ).toBe("drove it last, repair Nov 2, 2025");
  });
});
