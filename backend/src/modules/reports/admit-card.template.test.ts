import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildAdmitCardList,
  deriveRollNumberFromStudentCode,
  paginateCards,
  renderAdmitCardsHtml,
  toBengaliDigits,
} from "./admit-card.template.js";

describe("admit-card.template", () => {
  it("derives 2-digit roll number from the last two digits of Student ID", () => {
    assert.equal(deriveRollNumberFromStudentCode("202501"), "01");
    assert.equal(deriveRollNumberFromStudentCode("202502"), "02");
    assert.equal(deriveRollNumberFromStudentCode("202510"), "10");
    assert.equal(deriveRollNumberFromStudentCode("S-2026-005"), "05");
    assert.equal(deriveRollNumberFromStudentCode("ABC"), null);
  });

  it("converts ASCII digits to Bengali numerals", () => {
    assert.equal(toBengaliDigits("01"), "০১");
    assert.equal(toBengaliDigits("2027"), "২০২৭");
  });

  it("deduplicates students and sorts by derived roll number", () => {
    const cards = buildAdmitCardList([
      {
        enrollmentId: "e2",
        studentId: "s2",
        studentCode: "202510",
        fullName: "Rafiq Islam",
        className: "Class 5",
        rollNumber: null,
      },
      {
        enrollmentId: "e1",
        studentId: "s1",
        studentCode: "202501",
        fullName: "Amina Rahman",
        className: "Class 5",
        rollNumber: null,
      },
      {
        enrollmentId: "e1-dup",
        studentId: "s1",
        studentCode: "202501",
        fullName: "Amina Rahman",
        className: "Class 5",
        rollNumber: null,
      },
    ]);

    assert.equal(cards.length, 2);
    assert.equal(cards[0].rollDigits, "01");
    assert.equal(cards[0].rollLabelBn, "০১");
    assert.equal(cards[1].rollDigits, "10");
    assert.equal(cards[1].rollLabelBn, "১০");
  });

  it("paginates 35 students into 4 A4 pages (10, 10, 10, 5)", () => {
    const inputs = Array.from({ length: 35 }, (_, idx) => ({
      enrollmentId: `e-${idx + 1}`,
      studentId: `s-${idx + 1}`,
      studentCode: `2025${String(idx + 1).padStart(2, "0")}`,
      fullName: `শিক্ষার্থী ${idx + 1}`,
      className: "Class 6",
      rollNumber: null,
    }));

    const cards = buildAdmitCardList(inputs);
    const pages = paginateCards(cards, 10);

    assert.equal(pages.length, 4);
    assert.equal(pages[0].length, 10);
    assert.equal(pages[1].length, 10);
    assert.equal(pages[2].length, 10);
    assert.equal(pages[3].length, 5);
  });

  it("renders Bengali-only labels and excludes Student ID, logo, and exam routine", () => {
    const cards = buildAdmitCardList([
      {
        enrollmentId: "e1",
        studentId: "s1",
        studentCode: "202501",
        fullName: "আমিনা রহমান",
        className: "Class 5",
        rollNumber: null,
      },
    ]);

    const html = renderAdmitCardsHtml({
      schoolNameBn: "নবাবের বাগ মডেল হাই স্কুল",
      examType: "HALF_YEARLY",
      academicYearName: "2027",
      cards,
    });

    assert.match(html, /নবাবের বাগ মডেল হাই স্কুল/);
    assert.match(html, /পরীক্ষার প্রবেশপত্র/);
    assert.match(html, /অর্ধবার্ষিক পরীক্ষা/);
    assert.match(html, /২০২৭/);
    assert.match(html, /শিক্ষার্থীর নাম:/);
    assert.match(html, /শ্রেণি:/);
    assert.match(html, /৫ম শ্রেণি/);
    assert.match(html, /রোল নম্বর:/);
    assert.match(html, /০১/);
    assert.match(html, /প্রধান শিক্ষকের স্বাক্ষর/);
    // Ensure Student ID itself is NOT rendered anywhere on the card
    assert.doesNotMatch(html, /202501/);
  });
});
