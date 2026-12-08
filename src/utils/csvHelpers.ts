import { GradeLevel, MatchHistoryRecord, QuizQuestion } from '../types/quiz';

function escapeCsvCell(val: string | number | boolean): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportQuestionsToJson(questions: QuizQuestion[]): void {
  const clean = questions.map((q) => ({
    id: q.id,
    level: q.level,
    category: q.category,
    questionText: q.questionText,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
    iconType: q.iconType,
    difficulty: q.difficulty,
    active: q.active,
  }));
  const blob = new Blob([JSON.stringify(clean, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, `coding-quiz-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

export function exportQuestionsToCsv(questions: QuizQuestion[]): void {
  const headers = [
    'id',
    'level',
    'category',
    'questionText',
    'optionA',
    'optionB',
    'optionC',
    'optionD',
    'correctIndex',
    'explanation',
    'iconType',
    'difficulty',
    'active',
  ];
  const rows = questions.map((q) =>
    [
      q.id,
      q.level,
      q.category,
      q.questionText,
      q.options[0],
      q.options[1],
      q.options[2],
      q.options[3],
      q.correctIndex,
      q.explanation,
      q.iconType,
      q.difficulty,
      q.active,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, `coding-quiz-backup-${new Date().toISOString().slice(0, 10)}.csv`);
}

export function exportScoresToCsv(records: MatchHistoryRecord[]): void {
  const headers = [
    'id',
    'playerName',
    'classroom',
    'level',
    'score',
    'totalQuestions',
    'correctCount',
    'wrongCount',
    'accuracyPercent',
    'elapsedSeconds',
    'evaluationLabel',
    'createdAt',
  ];
  const rows = records.map((r) =>
    [
      r.id,
      r.playerName,
      r.classroom || '',
      r.level,
      r.score,
      r.totalQuestions,
      r.correctCount,
      r.wrongCount,
      r.accuracyPercent,
      r.elapsedSeconds,
      r.evaluationLabel,
      r.createdAtIso,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, `coding-quiz-scores-${new Date().toISOString().slice(0, 10)}.csv`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function parseCsvRows(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

export function parseImportedQuestionsFile(
  filename: string,
  content: string
): QuizQuestion[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.json')) {
    const parsed = JSON.parse(content);
    const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.questions) ? parsed.questions : [];
    if (!Array.isArray(arr) || arr.length === 0) {
      throw new Error('ไม่พบรายการข้อสอบในไฟล์ JSON');
    }
    return arr.map((item, index) => {
      const opts = Array.isArray(item.options)
        ? item.options
        : [item.optionA, item.optionB, item.optionC, item.optionD];
      const level: GradeLevel = item.level === 'p4_6' ? 'p4_6' : 'p1_3';
      return {
        id: String(item.id || `imp_${Date.now()}_${index}`),
        level,
        category: String(item.category || 'การคิดเชิงตรรกะและแบบรูป'),
        questionText: String(item.questionText || ''),
        options: [
          String(opts[0] || ''),
          String(opts[1] || ''),
          String(opts[2] || ''),
          String(opts[3] || ''),
        ],
        correctIndex: Number(item.correctIndex ?? 0),
        explanation: String(item.explanation || 'เฉลยคำตอบที่ถูกต้อง'),
        iconType: item.iconType || 'code',
        difficulty: item.difficulty === 'hard' || item.difficulty === 'medium' ? item.difficulty : 'easy',
        active: item.active !== false,
      };
    });
  }

  if (lower.endsWith('.csv')) {
    const rows = parseCsvRows(content);
    if (rows.length < 2) {
      throw new Error('ไฟล์ CSV ต้องมีหัวตารางและข้อมูลอย่างน้อย 1 แถว');
    }
    const headers = rows[0].map((h) => h.trim());
    const idxOf = (name: string) => headers.indexOf(name);
    const out: QuizQuestion[] = [];
    for (let r = 1; r < rows.length; r++) {
      const cols = rows[r];
      const getCol = (name: string, fallbackIdx: number) => {
        const i = idxOf(name);
        return (i >= 0 ? cols[i] : cols[fallbackIdx]) ?? '';
      };
      const questionText = getCol('questionText', 3).trim();
      if (!questionText) continue;
      const lvlRaw = getCol('level', 1).trim();
      const level: GradeLevel = lvlRaw === 'p4_6' ? 'p4_6' : 'p1_3';
      const correctRaw = Number(getCol('correctIndex', 8));
      out.push({
        id: getCol('id', 0).trim() || `csv_${Date.now()}_${r}`,
        level,
        category: getCol('category', 2).trim() || 'การคิดเชิงตรรกะและแบบรูป',
        questionText,
        options: [
          getCol('optionA', 4).trim(),
          getCol('optionB', 5).trim(),
          getCol('optionC', 6).trim(),
          getCol('optionD', 7).trim(),
        ],
        correctIndex: Number.isInteger(correctRaw) && correctRaw >= 0 && correctRaw <= 3 ? correctRaw : 0,
        explanation: getCol('explanation', 9).trim() || 'เฉลยคำตอบที่ถูกต้อง',
        iconType: (getCol('iconType', 10).trim() as QuizQuestion['iconType']) || 'code',
        difficulty:
          getCol('difficulty', 11).trim() === 'hard'
            ? 'hard'
            : getCol('difficulty', 11).trim() === 'medium'
            ? 'medium'
            : 'easy',
        active: getCol('active', 12).trim().toLowerCase() !== 'false',
      });
    }
    if (out.length === 0) {
      throw new Error('ไม่พบข้อมูลข้อสอบที่ถูกต้องในไฟล์ CSV');
    }
    return out;
  }

  throw new Error('รองรับเฉพาะไฟล์ .json หรือ .csv เท่านั้น');
}
