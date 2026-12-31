const CHAPTERS = [
  {
    id: 'cell_biology',
    name: 'Cell Biology',
    short: 'Cell Bio',
    count: 60,
    readTime: '~24 min read',
    syllabusRef: 'Section 1 · General Biology (Cells, Membranes, Organelles, Signaling, Apoptosis, Cycle)',
    colorVar: '--chart-6',
    histCount: 50,
    histNote: '50+ Qs (2011–26)'
  },
  {
    id: 'animal_physiology',
    name: 'Animal Physiology',
    short: 'Animal Phys.',
    count: 60,
    readTime: '~28 min read',
    syllabusRef: 'Section 2 · Animal Biology (7 systems + Development basics)',
    colorVar: '--chart-1',
    histCount: 46,
    histNote: '46 Qs (2005–21)'
  },
  {
    id: 'plant_biology',
    name: 'Plant Biology',
    short: 'Plant Bio',
    count: 60,
    readTime: '~22 min read',
    syllabusRef: 'Section 2 · Plant Biology (Tissues, Transport, PGRs, Photobiology)',
    colorVar: '--chart-2',
    histCount: 35,
    histNote: '35 Qs (2005–21)'
  },
  {
    id: 'immunology',
    name: 'Immunology',
    short: 'Immunology',
    count: 60,
    readTime: '~24 min read',
    syllabusRef: 'Section 2 · Basics of Immunology + Sec 3 Immuno-techniques',
    colorVar: '--chart-3',
    histCount: 39,
    histNote: '39 Qs (2005–21)'
  },
  {
    id: 'plant_biotech',
    name: 'Plant Biotechnology',
    short: 'Plant Biotech',
    count: 60,
    readTime: '~22 min read',
    syllabusRef: 'Section 2 · Tissue Culture, Transgenics & Stress Responses',
    colorVar: '--chart-4',
    histCount: 24,
    histNote: 'Recurring Qs'
  },
  {
    id: 'bioinformatics',
    name: 'Bioinformatics',
    short: 'Bioinformatics',
    count: 30,
    readTime: '~16 min read',
    syllabusRef: 'Section 3 · Computational Biology (Databases, Alignment, 3D Pred.)',
    colorVar: '--chart-5',
    histCount: 15,
    histNote: '1–2 Qs typical'
  }
];

// Question schema: [subtopic, difficulty('Easy'|'Medium'|'Hard'), pyq(bool), question, [A,B,C,D], answerIdx(0-3), explanation]
