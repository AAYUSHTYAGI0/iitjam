/* BioPrep JAM 2027 BT — 20-Year PYQ Archive Index (2007–2026)
 * Verified against official JAM 2027 BT Syllabus (IIT Kharagpur):
 *   https://jam.iitkgp.ac.in/docs/bt_2027_syllabus.pdf
 *
 * Built-in playable papers contain verbatim official questions (MCQ + MSQ + NAT)
 * paired with official IIT Final Answer Keys (visual-only diagram questions excluded
 * when they cannot be answered from text alone).
 * Remaining archive years link directly to official IIT / NDLI PDFs (no fabricated Qs).
 */
const PYQ_PAPERS = [
  {
    year: 2026, host: 'IIT Bombay', mode: 'inapp', pattern: 'CBT · MCQ + MSQ + NAT',
    durationMin: 180, totalInPaper: 60, qCount: 56, maxMarks: 93, mcq: 28, msq: 9, nat: 19,
    skippedFigures: 4, cutoffGen: 42.3, cutoffObc: 38.07, cutoffSc: 21.15,
    syllabusNote: '100% aligned with JAM 2027 BT syllabus (identical syllabus cycle).',
    pdfUrl: 'https://jam.iitkgp.ac.in/docs/2026_BT_QP_AK.pdf',
    keyUrl: 'https://jam2026.iitb.ac.in/files/BT_AK.pdf'
  },
  {
    year: 2025, host: 'IIT Delhi', mode: 'inapp', pattern: 'CBT · MCQ + MSQ + NAT',
    durationMin: 180, totalInPaper: 60, qCount: 58, maxMarks: 96, mcq: 30, msq: 9, nat: 19,
    skippedFigures: 2, cutoffGen: 24.46, cutoffObc: 22.01, cutoffSc: 12.23,
    syllabusNote: '100% aligned with JAM 2027 BT syllabus (all 3 sections A/B/C).',
    pdfUrl: 'https://jam.iitkgp.ac.in/docs/2025_BT_QP_AK.pdf',
    keyUrl: 'https://jam2025.iitd.ac.in/jam2025/BT_Finalkey.pdf'
  },
  {
    year: 2024, host: 'IIT Madras', mode: 'inapp', pattern: 'CBT · MCQ + MSQ + NAT',
    durationMin: 180, totalInPaper: 60, qCount: 59, maxMarks: 98, mcq: 30, msq: 10, nat: 19,
    skippedFigures: 1, cutoffGen: null, cutoffObc: null, cutoffSc: null,
    syllabusNote: '100% aligned with JAM 2027 BT syllabus (includes official key).',
    pdfUrl: 'https://jam.iitkgp.ac.in/docs/2024_BT_QP_AK.pdf',
    keyUrl: 'https://jam.iitkgp.ac.in/docs/2024_BT_QP_AK.pdf'
  },
  {
    year: 2023, host: 'IIT Guwahati', mode: 'inapp', pattern: 'CBT · MCQ + MSQ + NAT',
    durationMin: 180, totalInPaper: 60, qCount: 57, maxMarks: 94, mcq: 29, msq: 8, nat: 20,
    skippedFigures: 3, cutoffGen: null, cutoffObc: null, cutoffSc: null,
    syllabusNote: '100% aligned with JAM 2027 BT syllabus (includes official key).',
    pdfUrl: 'https://jam.iitkgp.ac.in/docs/2023_BT_QP_AK.pdf',
    keyUrl: 'https://jam.iitkgp.ac.in/docs/2023_BT_QP_AK.pdf'
  },
  {
    year: 2022, host: 'IIT Roorkee', mode: 'inapp', pattern: 'CBT · MCQ + MSQ + NAT',
    durationMin: 180, totalInPaper: 60, qCount: 57, maxMarks: 95, mcq: 29, msq: 10, nat: 18,
    skippedFigures: 3, cutoffGen: null, cutoffObc: null, cutoffSc: null,
    syllabusNote: '100% aligned with JAM 2027 BT syllabus (Marks-to-All & alt keys supported).',
    pdfUrl: 'https://jam.iitkgp.ac.in/docs/2022_BT_QP.pdf',
    keyUrl: 'https://jam.iitr.ac.in/assets/AK2022/AnswerKey_BT_JAM2022.pdf'
  },
  {
    year: 2021, host: 'IISc Bengaluru', mode: 'pdf', pattern: 'CBT · MCQ + MSQ + NAT',
    durationMin: 180, totalInPaper: 60, qCount: 0, maxMarks: 100, mcq: 30, msq: 10, nat: 20,
    syllabusNote: 'Matches current JAM 2027 BT syllabus. Separate final answer key PDF not bundled in official mirror.',
    pdfUrl: 'https://jam2026.iitb.ac.in/files/BT2021.pdf',
    keyUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt_2021'
  },
  {
    year: 2020, host: 'IIT Kanpur', mode: 'pdf', pattern: 'CBT · MCQ + MSQ + NAT',
    durationMin: 180, totalInPaper: 60, qCount: 0, maxMarks: 100, mcq: 30, msq: 10, nat: 20,
    syllabusNote: 'Matches current JAM 2027 BT syllabus. Official PDF & NDLI archive link.',
    pdfUrl: 'https://jam2026.iitb.ac.in/files/BT2020.pdf',
    keyUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt_2020'
  },
  {
    year: 2019, host: 'IIT Kharagpur', mode: 'pdf', pattern: 'CBT · MCQ + MSQ + NAT',
    durationMin: 180, totalInPaper: 60, qCount: 0, maxMarks: 100, mcq: 30, msq: 10, nat: 20,
    syllabusNote: 'Matches current JAM 2027 BT syllabus. Official PDF & NDLI archive link.',
    pdfUrl: 'https://jam2026.iitb.ac.in/files/BT2019.pdf',
    keyUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt_2019'
  },
  {
    year: 2018, host: 'IIT Bombay', mode: 'inapp', pattern: 'CBT · MCQ + MSQ + NAT',
    durationMin: 180, totalInPaper: 60, qCount: 59, maxMarks: 99, mcq: 29, msq: 10, nat: 20,
    skippedFigures: 1, cutoffGen: null, cutoffObc: null, cutoffSc: null,
    syllabusNote: '100% aligned with JAM 2027 BT syllabus (includes official key).',
    pdfUrl: 'https://jam2026.iitb.ac.in/files/BT2018.pdf',
    keyUrl: 'https://jam2026.iitb.ac.in/files/BT2018.pdf'
  },
  {
    year: 2017, host: 'IIT Delhi', mode: 'pdf', pattern: 'CBT · MCQ + MSQ + NAT',
    durationMin: 180, totalInPaper: 60, qCount: 0, maxMarks: 100, mcq: 30, msq: 10, nat: 20,
    syllabusNote: 'Scanned official PDF (image pages). Aligned with JAM 2027 BT syllabus.',
    pdfUrl: 'https://jam2026.iitb.ac.in/files/BT2017.pdf',
    keyUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt_2017'
  },
  {
    year: 2016, host: 'IIT Madras', mode: 'inapp', pattern: 'CBT · MCQ + MSQ + NAT',
    durationMin: 180, totalInPaper: 60, qCount: 57, maxMarks: 95, mcq: 29, msq: 9, nat: 19,
    skippedFigures: 3, cutoffGen: null, cutoffObc: null, cutoffSc: null,
    syllabusNote: '100% aligned with JAM 2027 BT syllabus (zero embedded images, official key).',
    pdfUrl: 'https://jam2026.iitb.ac.in/files/BT2016.pdf',
    keyUrl: 'https://jam2026.iitb.ac.in/files/BT2016.pdf'
  },
  {
    year: 2015, host: 'IIT Guwahati', mode: 'pdf', pattern: 'CBT · MCQ + MSQ + NAT',
    durationMin: 180, totalInPaper: 60, qCount: 0, maxMarks: 100, mcq: 30, msq: 10, nat: 20,
    syllabusNote: 'First CBT-era paper (many embedded formula images). View official PDF.',
    pdfUrl: 'https://jam2026.iitb.ac.in/files/BT2015.pdf',
    keyUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt_2015'
  },
  {
    year: 2014, host: 'IIT Kanpur', mode: 'pdf', pattern: 'OMR · 100 MCQs',
    durationMin: 180, totalInPaper: 100, qCount: 0, maxMarks: 100, mcq: 100, msq: 0, nat: 0,
    syllabusNote: 'Pre-CBT scanned OMR paper. Focus on General Bio, Biochem, Micro & RDT Qs matching JAM 2027.',
    pdfUrl: 'https://jam2026.iitb.ac.in/files/BT2014.pdf',
    keyUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt_2014'
  },
  {
    year: 2013, host: 'IIT Delhi', mode: 'pdf', pattern: 'OMR · 100 MCQs',
    durationMin: 180, totalInPaper: 100, qCount: 0, maxMarks: 100, mcq: 100, msq: 0, nat: 0,
    syllabusNote: 'Pre-CBT scanned OMR paper. Core Biology & PCM concepts remain in JAM 2027 syllabus.',
    pdfUrl: 'https://jam2026.iitb.ac.in/files/BT2013.pdf',
    keyUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt_2013'
  },
  {
    year: 2012, host: 'IIT Bombay', mode: 'pdf', pattern: 'OMR · 100 MCQs (3m / −1)',
    durationMin: 180, totalInPaper: 100, qCount: 0, maxMarks: 300, mcq: 100, msq: 0, nat: 0,
    syllabusNote: 'Pre-CBT OMR format (+3/−1). Skip any out-of-syllabus classical taxonomy/descriptive topics.',
    pdfUrl: 'https://jam2026.iitb.ac.in/files/BT2012.pdf',
    keyUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt_2012'
  },
  {
    year: 2011, host: 'IIT Madras', mode: 'pdf', pattern: '60 MCQs + Subjective',
    durationMin: 180, totalInPaper: 70, qCount: 0, maxMarks: 300, mcq: 60, msq: 0, nat: 0,
    syllabusNote: 'Legacy mixed format (MCQ + descriptive). Practice only objective Qs matching JAM 2027 syllabus.',
    pdfUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt',
    keyUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt'
  },
  {
    year: 2010, host: 'IIT Kanpur', mode: 'pdf', pattern: '60 MCQs + Subjective',
    durationMin: 180, totalInPaper: 70, qCount: 0, maxMarks: 300, mcq: 60, msq: 0, nat: 0,
    syllabusNote: 'Legacy mixed format (NDLI official archive). Skip subjective essay parts.',
    pdfUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt',
    keyUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt'
  },
  {
    year: 2009, host: 'IIT Roorkee', mode: 'pdf', pattern: '60 MCQs + Subjective',
    durationMin: 180, totalInPaper: 70, qCount: 0, maxMarks: 300, mcq: 60, msq: 0, nat: 0,
    syllabusNote: 'Legacy mixed format (NDLI official archive). Useful for core Biochem/Genetics/Micro MCQs.',
    pdfUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt',
    keyUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt'
  },
  {
    year: 2008, host: 'IIT Kharagpur', mode: 'pdf', pattern: '60 MCQs + Subjective',
    durationMin: 180, totalInPaper: 70, qCount: 0, maxMarks: 300, mcq: 60, msq: 0, nat: 0,
    syllabusNote: 'Legacy mixed format (NDLI official archive). Filter to JAM 2027 syllabus topics.',
    pdfUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt',
    keyUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt'
  },
  {
    year: 2007, host: 'IIT Guwahati', mode: 'pdf', pattern: '60 MCQs + Subjective',
    durationMin: 180, totalInPaper: 70, qCount: 0, maxMarks: 300, mcq: 60, msq: 0, nat: 0,
    syllabusNote: 'Legacy mixed format (NDLI official archive). Useful for conceptual Biology practice.',
    pdfUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt_2007',
    keyUrl: 'https://ndl.iitkgp.ac.in/cd_document/joint_msc/jam/bt_2007'
  }
];
