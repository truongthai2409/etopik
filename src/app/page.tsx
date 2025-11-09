'use client';

import { useState, useRef, useEffect } from 'react';

interface Cell {
  id: string;
  content: string;
  isEmpty: boolean;
}

interface GradeResult {
  score: number;
  totalCells: number;
  correctCells: number;
  errors: Array<{
    cellId: string;
    rule: string;
    message: string;
  }>;
}

const GRID_ROWS = 20;
const GRID_COLS = 20;

export default function KoreanWritingTest() {
  const [cells, setCells] = useState<Cell[]>(() => 
    Array.from({ length: GRID_ROWS * GRID_COLS }, (_, i) => ({
      id: `cell-${i}`,
      content: '',
      isEmpty: true,
    }))
  );
  const [currentCellIndex, setCurrentCellIndex] = useState<number | null>(null);
  const [gradeResult, setGradeResult] = useState<GradeResult | null>(null);
  const [isGrading, setIsGrading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Get row and col from index
  const getRowCol = (index: number) => ({
    row: Math.floor(index / GRID_COLS),
    col: index % GRID_COLS,
  });

  // Get index from row and col
  const getIndex = (row: number, col: number) => row * GRID_COLS + col;

  // Check if character is Korean
  const isKoreanChar = (char: string) => /[가-힣]/.test(char);

  // Check if character is number or unit
  const isNumberOrUnit = (char: string) => /[0-9.%]/.test(char);

  // AI Grading Logic
  const gradeWriting = (): GradeResult => {
    const errors: GradeResult['errors'] = [];
    let correctCells = 0;
    let totalFilledCells = 0;

    // Rule 1: Each Korean character should be in one cell
    cells.forEach((cell, index) => {
      if (cell.content && !cell.isEmpty) {
        totalFilledCells++;
        const content = cell.content.trim();
        
        // Check if multiple Korean characters in one cell
        if (content.length > 1 && isKoreanChar(content)) {
          const koreanChars = content.match(/[가-힣]/g);
          if (koreanChars && koreanChars.length > 1) {
            errors.push({
              cellId: cell.id,
              rule: '글자',
              message: '한 글자는 한 칸에만 써야 합니다',
            });
            return;
          }
        }

        // Rule 2: Paragraph start should be indented (first cell of row should be empty)
        const { row, col } = getRowCol(index);
        if (row > 0 && col === 0 && cell.content) {
          const prevRowLastCell = cells[getIndex(row - 1, GRID_COLS - 1)];
          if (prevRowLastCell.isEmpty || prevRowLastCell.content === '') {
            // This might be a new paragraph, check if previous row ended with period
            let prevRowHasPeriod = false;
            for (let c = GRID_COLS - 1; c >= 0; c--) {
              const prevCell = cells[getIndex(row - 1, c)];
              if (prevCell.content === '.' || prevCell.content === '。') {
                prevRowHasPeriod = true;
                break;
              }
              if (!prevCell.isEmpty && prevCell.content !== '') {
                break;
              }
            }
            
            if (prevRowHasPeriod) {
              errors.push({
                cellId: cell.id,
                rule: '단락시작',
                message: '새 단락은 한 칸 들여쓰기 해야 합니다',
              });
              return;
            }
          }
        }

        // Rule 3: Numbers and units should have space between them
        if (isNumberOrUnit(content)) {
          const { row, col } = getRowCol(index);
          // Check if this is a number followed by a unit
          if (/[0-9]/.test(content) && col < GRID_COLS - 1) {
            const nextCell = cells[index + 1];
            if (!nextCell.isEmpty && /[년월일%]/.test(nextCell.content)) {
              // Should have space, but next cell is not empty
              if (nextCell.content.trim() !== '') {
                errors.push({
                  cellId: cell.id,
                  rule: '숫자, 단위',
                  message: '숫자와 단위 사이에 공백이 필요합니다',
                });
                return;
              }
            }
          }
        }

        correctCells++;
      }
    });

    const score = totalFilledCells > 0 
      ? Math.round((correctCells / totalFilledCells) * 100) 
      : 0;

    return {
      score,
      totalCells: totalFilledCells,
      correctCells,
      errors,
    };
  };

  const handleCellClick = (index: number) => {
    setCurrentCellIndex(index);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (currentCellIndex === null) return;

    const value = e.target.value;
    const cell = cells[currentCellIndex];
    
    // Only allow single character or empty
    if (value.length <= 1) {
      setCells(prev => prev.map((c, i) => 
        i === currentCellIndex 
          ? { ...c, content: value, isEmpty: value === '' }
          : c
      ));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (currentCellIndex === null) return;

    const { row, col } = getRowCol(currentCellIndex);

    switch (e.key) {
      case 'ArrowRight':
        e.preventDefault();
        if (col < GRID_COLS - 1) {
          setCurrentCellIndex(currentCellIndex + 1);
        }
        break;
      case 'ArrowLeft':
        e.preventDefault();
        if (col > 0) {
          setCurrentCellIndex(currentCellIndex - 1);
        }
        break;
      case 'ArrowDown':
        e.preventDefault();
        if (row < GRID_ROWS - 1) {
          setCurrentCellIndex(currentCellIndex + GRID_COLS);
        }
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (row > 0) {
          setCurrentCellIndex(currentCellIndex - GRID_COLS);
        }
        break;
      case 'Backspace':
        if (cells[currentCellIndex].content === '' && col > 0) {
          setCurrentCellIndex(currentCellIndex - 1);
        }
        break;
    }
  };

  const handleGrade = () => {
    setIsGrading(true);
    setTimeout(() => {
      const result = gradeWriting();
      setGradeResult(result);
      setIsGrading(false);
    }, 500);
  };

  const handleClear = () => {
    setCells(Array.from({ length: GRID_ROWS * GRID_COLS }, (_, i) => ({
      id: `cell-${i}`,
      content: '',
      isEmpty: true,
    })));
    setGradeResult(null);
    setCurrentCellIndex(null);
  };

  const getCellError = (cellId: string) => {
    return gradeResult?.errors.find(e => e.cellId === cellId);
  };

  useEffect(() => {
    if (currentCellIndex !== null && inputRef.current) {
      inputRef.current.focus();
    }
  }, [currentCellIndex]);

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 to-indigo-100 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-2xl shadow-xl p-6 md:p-8">
          <h1 className="text-3xl md:text-4xl font-bold text-center mb-2 text-gray-800">
            한국어 원고지 작성 테스트
          </h1>
          <p className="text-center text-gray-600 mb-6">
            AI 채점 시스템 - 각 글자는 한 칸에만 작성하세요
          </p>

          {/* Control Buttons */}
          <div className="flex gap-4 mb-6 justify-center flex-wrap">
            <button
              onClick={handleGrade}
              disabled={isGrading}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-md"
            >
              {isGrading ? '채점 중...' : 'AI 채점하기'}
            </button>
            <button
              onClick={handleClear}
              className="px-6 py-3 bg-gray-600 text-white rounded-lg font-semibold hover:bg-gray-700 transition-colors shadow-md"
            >
              전체 지우기
            </button>
          </div>

          {/* Grade Result */}
          {gradeResult && (
            <div className="mb-6 p-4 bg-linear-to-r from-blue-50 to-indigo-50 rounded-lg border-2 border-blue-200">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <h3 className="text-xl font-bold text-gray-800 mb-2">채점 결과</h3>
                  <div className="text-3xl font-bold text-blue-600">
                    {gradeResult.score}점
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    정답: {gradeResult.correctCells} / 전체: {gradeResult.totalCells}
                  </p>
                </div>
                {gradeResult.errors.length > 0 && (
                  <div className="flex-1 min-w-[200px]">
                    <h4 className="font-semibold text-gray-700 mb-2">오류 내역:</h4>
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {gradeResult.errors.map((error, idx) => (
                        <div key={idx} className="text-sm text-red-600">
                          <span className="font-medium">[{error.rule}]</span> {error.message}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Writing Rules Guide */}
          <div className="mb-6 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
            <h3 className="font-semibold text-gray-800 mb-2">작성 규칙:</h3>
            <ul className="text-sm text-gray-700 space-y-1 list-disc list-inside">
              <li>글자: 한 글자는 한 칸에만 작성</li>
              <li>단락시작: 새 단락은 한 칸 들여쓰기</li>
              <li>단락 바꾸기: 문장 끝(.) 다음 줄은 들여쓰기</li>
              <li>숫자, 단위: 숫자와 단위 사이에 공백 필요 (예: 2020 년, 3.5 %)</li>
            </ul>
          </div>

          {/* Grid */}
          <div className="bg-white border-2 border-gray-300 rounded-lg p-4 overflow-x-auto">
            <div 
              className="grid gap-0 mx-auto"
              style={{
                gridTemplateColumns: `repeat(${GRID_COLS}, minmax(0, 1fr))`,
                width: 'fit-content',
              }}
            >
              {cells.map((cell, index) => {
                const error = getCellError(cell.id);
                const { row, col } = getRowCol(index);
                const isFirstCol = col === 0;
                
                return (
                  <div
                    key={cell.id}
                    onClick={() => handleCellClick(index)}
                    className={`
                      w-8 h-8 md:w-10 md:h-10 border border-gray-300 flex items-center justify-center
                      cursor-pointer transition-all text-sm md:text-base
                      ${currentCellIndex === index ? 'ring-2 ring-blue-500 ring-offset-1 z-10' : ''}
                      ${error ? 'bg-red-100 border-red-400' : ''}
                      ${!error && !cell.isEmpty && gradeResult ? 'bg-green-100 border-green-400' : ''}
                      ${cell.isEmpty ? 'bg-white hover:bg-gray-50' : 'bg-blue-50'}
                      ${isFirstCol ? 'border-l-2 border-l-gray-400' : ''}
                    `}
                  >
                    {currentCellIndex === index ? (
                      <input
                        ref={inputRef}
                        type="text"
                        value={cell.content}
                        onChange={handleInputChange}
                        onKeyDown={handleKeyDown}
                        className="w-full h-full text-center border-none outline-none bg-transparent"
                        maxLength={1}
                      />
                    ) : (
                      <span className={error ? 'text-red-600 font-bold' : ''}>
                        {cell.content || ''}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Instructions */}
          <div className="mt-6 p-4 bg-gray-50 rounded-lg">
            <h3 className="font-semibold text-gray-800 mb-2">사용 방법:</h3>
            <ul className="text-sm text-gray-700 space-y-1">
              <li>• 칸을 클릭하여 글자를 입력하세요</li>
              <li>• 화살표 키로 이동할 수 있습니다</li>
              <li>• 작성 후 "AI 채점하기" 버튼을 클릭하세요</li>
              <li>• 빨간색 칸은 오류, 초록색 칸은 정답입니다</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
