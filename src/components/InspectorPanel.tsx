import { useMemo, useRef, useState } from 'react';
import { searchDictionary } from '../data/turkishWordList';
import { findTieredSlotCandidates } from '../engine/gridAnalysis';
import type {
  GridDiagnostics,
  GridImageItem,
  InspectorTab,
  PuzzleIssue,
  SlotInfo,
  WordScoreEntry,
} from '../types/crossword';
import { toTurkishUpper } from '../utils/turkish';
import { IconClose, IconSearch, IconUpload } from './Icons';

interface InspectorPanelProps {
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  issue: PuzzleIssue;
  slots: SlotInfo[];
  activeSlot: SlotInfo | null;
  diagnostics: GridDiagnostics;
  wordList: WordScoreEntry[];
  minScore: number;
  onMinScoreChange: (score: number) => void;
  selectedImageId: string | null;
  onSelectImage: (id: string | null) => void;
  onFillSlot: (slotId: string, word: string) => void;
  onAutofill: (scope: 'region' | 'all') => void;
  onFocusSlot: (slot: SlotInfo) => void;
  onUpdateClue: (slotId: string, clue: string) => void;
  onUpdateWordScore: (word: string, score: number) => void;
  onExcludeWord: (word: string) => void;
  onRestoreExcludedWord: (word: string) => void;
  onAddImage: (image: Omit<GridImageItem, 'id'>) => void;
  onUpdateImage: (id: string, patch: Partial<GridImageItem>) => void;
  onRemoveImage: (id: string) => void;
}

function formatSlotLabel(slot: SlotInfo): string {
  return slot.direction === 'across'
    ? `Yatay · S${slot.row + 1}`
    : `Dikey · K${slot.col + 1}`;
}

export function InspectorPanel({
  activeTab,
  onTabChange,
  issue,
  slots,
  activeSlot,
  diagnostics,
  wordList,
  minScore,
  onMinScoreChange,
  selectedImageId,
  onSelectImage,
  onFillSlot,
  onAutofill,
  onFocusSlot,
  onUpdateClue,
  onUpdateWordScore,
  onExcludeWord,
  onRestoreExcludedWord,
  onAddImage,
  onUpdateImage,
  onRemoveImage,
}: InspectorPanelProps) {
  const [dictQuery, setDictQuery] = useState('');
  const [dictSource, setDictSource] = useState<'primary' | 'tdk'>('primary');
  const [showTdkFallback, setShowTdkFallback] = useState(false);
  const [clueFilter, setClueFilter] = useState<'all' | 'missing'>('all');
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [editingScoreWord, setEditingScoreWord] = useState<string | null>(null);
  const [editingScoreVal, setEditingScoreVal] = useState('');

  const imgUploadRef = useRef<HTMLInputElement | null>(null);

  const usedComplete = useMemo(() => {
    const set = new Set<string>();
    for (const s of slots) {
      if (s.isComplete) set.add(s.pattern);
    }
    return set;
  }, [slots]);

  const tieredCandidates = useMemo(() => {
    if (!activeSlot) return { primary: [], fallback: [] };
    return findTieredSlotCandidates(
      activeSlot.pattern,
      wordList,
      usedComplete,
      minScore,
      120
    );
  }, [activeSlot, wordList, usedComplete, minScore]);

  const primaryList = useMemo(
    () => wordList.filter((w) => w.source === 'primary'),
    [wordList]
  );

  const tdkList = useMemo(
    () => wordList.filter((w) => w.source === 'tdk'),
    [wordList]
  );

  const dictResults = useMemo(
    () =>
      searchDictionary(
        dictSource === 'primary' ? primaryList : tdkList,
        dictQuery,
        minScore,
        200
      ),
    [dictSource, primaryList, tdkList, dictQuery, minScore]
  );

  const selectedImage = useMemo(
    () =>
      issue.images.find((i) => i.id === selectedImageId) ??
      issue.images[0] ??
      null,
    [issue.images, selectedImageId]
  );

  const acrossSlots = useMemo(
    () =>
      slots.filter(
        (s) =>
          s.direction === 'across' &&
          (clueFilter === 'all' || !(issue.clues[s.id] ?? '').trim())
      ),
    [slots, clueFilter, issue.clues]
  );

  const downSlots = useMemo(
    () =>
      slots.filter(
        (s) =>
          s.direction === 'down' &&
          (clueFilter === 'all' || !(issue.clues[s.id] ?? '').trim())
      ),
    [slots, clueFilter, issue.clues]
  );

  const handleImageUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setUploadErr('Geçersiz dosya.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setUploadErr('Maks. 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const defaultW = Math.min(3, issue.cols);
        const defaultH = Math.min(3, issue.rows);
        onAddImage({
          sourceId: `custom-${Date.now()}`,
          dataUrl: reader.result,
          row: Math.max(0, Math.floor((issue.rows - defaultH) / 2)),
          col: Math.max(0, Math.floor((issue.cols - defaultW) / 2)),
          width: defaultW,
          height: defaultH,
        });
        setUploadErr(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const commitScoreEdit = (word: string) => {
    const val = Number(editingScoreVal);
    if (Number.isFinite(val)) {
      onUpdateWordScore(word, Math.max(0, Math.min(100, Math.round(val))));
    }
    setEditingScoreWord(null);
  };

  return (
    <aside className="right-rail" aria-label="Panel">
      <div className="inspector-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'fill'}
          className={`side-tab ${activeTab === 'fill' ? 'is-active' : ''}`}
          onClick={() => onTabChange('fill')}
        >
          Doldur
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'clues'}
          className={`side-tab ${activeTab === 'clues' ? 'is-active' : ''}`}
          onClick={() => onTabChange('clues')}
        >
          İpuçları
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'image'}
          className={`side-tab ${activeTab === 'image' ? 'is-active' : ''}`}
          onClick={() => onTabChange('image')}
        >
          Görsel
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'dictionary'}
          className={`side-tab ${activeTab === 'dictionary' ? 'is-active' : ''}`}
          onClick={() => onTabChange('dictionary')}
        >
          Sözlük
        </button>
      </div>

      <div className="inspector-content">
        {activeTab === 'fill' && (
          <div className="tab-pane" role="tabpanel">
            <div className="rail-section">
              <div className="active-slot-head">
                {activeSlot ? (
                  <>
                    <strong>{formatSlotLabel(activeSlot)}</strong>
                    <span className="slot-pattern-label">
                      {activeSlot.pattern}
                    </span>
                  </>
                ) : (
                  <span className="empty-inline">—</span>
                )}
              </div>

              <div className="fill-actions-row">
                <button
                  type="button"
                  className="text-action text-action-primary"
                  onClick={() => onAutofill('region')}
                  disabled={!activeSlot}
                >
                  Bölgeyi Doldur
                </button>
                <button
                  type="button"
                  className="text-action"
                  onClick={() => onAutofill('all')}
                >
                  Tümünü Doldur
                </button>
              </div>

              <div className="filter-line">
                <span className="filter-lbl">Puan:</span>
                {[0, 45, 60, 75].map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    className={`option-text ${minScore === sc ? 'is-active' : ''}`}
                    onClick={() => onMinScoreChange(sc)}
                  >
                    {sc === 0 ? 'Tümü' : `${sc}+`}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const hasPrimary = tieredCandidates.primary.length > 0;
              const showingFallback = !hasPrimary || showTdkFallback;
              const activeCount = hasPrimary
                ? tieredCandidates.primary.length
                : tieredCandidates.fallback.length;
              const activeSourceLabel = hasPrimary ? 'kelimeler.txt' : 'TDK yedek';

              return (
                <>
                  <div className="words-summary">
                    <span>
                      {activeCount} aday · {activeSourceLabel}
                    </span>
                    {activeSlot && <span>{activeSlot.length} harf</span>}
                  </div>

                  {tieredCandidates.primary.length === 0 &&
                  tieredCandidates.fallback.length === 0 ? (
                    <p className="empty-copy">Aday yok.</p>
                  ) : (
                    <>
                      {hasPrimary && (
                        <ul className="candidate-list">
                          {tieredCandidates.primary.map((item) => (
                            <li key={item.word} className="cand-row">
                              <button
                                type="button"
                                className="cand-main"
                                onClick={() =>
                                  activeSlot &&
                                  onFillSlot(activeSlot.id, item.word)
                                }
                              >
                                <span className="word-text">{item.word}</span>
                              </button>
                              {editingScoreWord === item.word ? (
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  className="line-input score-edit-input"
                                  value={editingScoreVal}
                                  autoFocus
                                  onChange={(e) =>
                                    setEditingScoreVal(e.target.value)
                                  }
                                  onBlur={() => commitScoreEdit(item.word)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter')
                                      commitScoreEdit(item.word);
                                    if (e.key === 'Escape')
                                      setEditingScoreWord(null);
                                  }}
                                />
                              ) : (
                                <button
                                  type="button"
                                  className="score-btn"
                                  onClick={() => {
                                    setEditingScoreWord(item.word);
                                    setEditingScoreVal(String(item.score));
                                  }}
                                >
                                  {item.score}
                                </button>
                              )}
                              <button
                                type="button"
                                className="row-remove-btn"
                                aria-label={`${item.word} hariç tut`}
                                onClick={() => onExcludeWord(item.word)}
                              >
                                <IconClose size={12} />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      {hasPrimary && tieredCandidates.fallback.length > 0 && (
                        <div className="fallback-toggle-row">
                          <button
                            type="button"
                            className="text-link-subtle"
                            onClick={() => setShowTdkFallback((prev) => !prev)}
                          >
                            {showTdkFallback
                              ? 'TDK yedek gizle'
                              : `TDK yedek (+${tieredCandidates.fallback.length})`}
                          </button>
                        </div>
                      )}

                      {showingFallback &&
                        tieredCandidates.fallback.length > 0 && (
                          <ul className="candidate-list">
                            {tieredCandidates.fallback.map((item) => (
                              <li key={item.word} className="cand-row">
                                <button
                                  type="button"
                                  className="cand-main"
                                  onClick={() =>
                                    activeSlot &&
                                    onFillSlot(activeSlot.id, item.word)
                                  }
                                >
                                  <span className="word-text">{item.word}</span>
                                </button>
                                {editingScoreWord === item.word ? (
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    className="line-input score-edit-input"
                                    value={editingScoreVal}
                                    autoFocus
                                    onChange={(e) =>
                                      setEditingScoreVal(e.target.value)
                                    }
                                    onBlur={() => commitScoreEdit(item.word)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter')
                                        commitScoreEdit(item.word);
                                      if (e.key === 'Escape')
                                        setEditingScoreWord(null);
                                    }}
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    className="score-btn"
                                    onClick={() => {
                                      setEditingScoreWord(item.word);
                                      setEditingScoreVal(String(item.score));
                                    }}
                                  >
                                    {item.score}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="row-remove-btn"
                                  aria-label={`${item.word} hariç tut`}
                                  onClick={() => onExcludeWord(item.word)}
                                >
                                  <IconClose size={12} />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                    </>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {activeTab === 'clues' && (
          <div className="tab-pane" role="tabpanel">
            <div className="words-summary">
              <span>
                {slots.length - diagnostics.summary.uncluedCount} / {slots.length}
              </span>
              <div className="option-row">
                <button
                  type="button"
                  className={`option-text ${
                    clueFilter === 'all' ? 'is-active' : ''
                  }`}
                  onClick={() => setClueFilter('all')}
                >
                  Tümü
                </button>
                <button
                  type="button"
                  className={`option-text ${
                    clueFilter === 'missing' ? 'is-active' : ''
                  }`}
                  onClick={() => setClueFilter('missing')}
                >
                  Eksik
                </button>
              </div>
            </div>

            <div className="clue-group">
              <div className="section-label">Yatay</div>
              {acrossSlots.map((slot) => (
                <div
                  key={slot.id}
                  className={`clue-row ${
                    activeSlot?.id === slot.id ? 'is-active' : ''
                  }`}
                >
                  <button
                    type="button"
                    className="clue-head-btn"
                    onClick={() => onFocusSlot(slot)}
                  >
                    <span>S{slot.row + 1}</span>
                    <span className="clue-pattern">{slot.pattern}</span>
                    <span>({slot.length})</span>
                  </button>
                  <input
                    type="text"
                    className="line-input clue-line-input"
                    value={issue.clues[slot.id] ?? ''}
                    placeholder="İpucu"
                    onFocus={() => onFocusSlot(slot)}
                    onChange={(e) => onUpdateClue(slot.id, e.target.value)}
                  />
                </div>
              ))}
            </div>

            <div className="clue-group">
              <div className="section-label">Dikey</div>
              {downSlots.map((slot) => (
                <div
                  key={slot.id}
                  className={`clue-row ${
                    activeSlot?.id === slot.id ? 'is-active' : ''
                  }`}
                >
                  <button
                    type="button"
                    className="clue-head-btn"
                    onClick={() => onFocusSlot(slot)}
                  >
                    <span>K{slot.col + 1}</span>
                    <span className="clue-pattern">{slot.pattern}</span>
                    <span>({slot.length})</span>
                  </button>
                  <input
                    type="text"
                    className="line-input clue-line-input"
                    value={issue.clues[slot.id] ?? ''}
                    placeholder="İpucu"
                    onFocus={() => onFocusSlot(slot)}
                    onChange={(e) => onUpdateClue(slot.id, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'image' && (
          <div className="tab-pane" role="tabpanel">
            <div className="rail-section">
              <div className="section-label-row">
                <span className="section-label">Ekle</span>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => imgUploadRef.current?.click()}
                >
                  <IconUpload size={12} /> Yükle
                </button>
              </div>
              <input
                ref={imgUploadRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    handleImageUpload(f);
                    e.target.value = '';
                  }
                }}
              />
              {uploadErr && <p className="field-error">{uploadErr}</p>}
            </div>

            {issue.images.length > 0 && (
              <div className="rail-section">
                <div className="section-label">Aktif Görseller</div>
                <ul className="img-select-list">
                  {issue.images.map((img, idx) => (
                    <li
                      key={img.id}
                      className={`img-select-row ${
                        selectedImage?.id === img.id ? 'is-selected' : ''
                      }`}
                    >
                      <button
                        type="button"
                        className="img-select-btn"
                        onClick={() => onSelectImage(img.id)}
                      >
                        <span>Görsel {idx + 1}</span>
                        <span>
                          {img.width}×{img.height}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="row-remove-btn"
                        aria-label="Kaldır"
                        onClick={() => onRemoveImage(img.id)}
                      >
                        <IconClose size={12} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {selectedImage && (
              <div className="rail-section">
                <div className="section-label">Boyut / Konum</div>
                <div className="coord-grid">
                  <div className="meta-field">
                    <label htmlFor="img-w-input">Genişlik</label>
                    <input
                      id="img-w-input"
                      type="number"
                      min={1}
                      max={issue.cols}
                      className="line-input"
                      value={selectedImage.width}
                      onChange={(e) =>
                        onUpdateImage(selectedImage.id, {
                          width: Math.max(
                            1,
                            Math.min(issue.cols, Number(e.target.value) || 1)
                          ),
                        })
                      }
                    />
                  </div>
                  <div className="meta-field">
                    <label htmlFor="img-h-input">Yükseklik</label>
                    <input
                      id="img-h-input"
                      type="number"
                      min={1}
                      max={issue.rows}
                      className="line-input"
                      value={selectedImage.height}
                      onChange={(e) =>
                        onUpdateImage(selectedImage.id, {
                          height: Math.max(
                            1,
                            Math.min(issue.rows, Number(e.target.value) || 1)
                          ),
                        })
                      }
                    />
                  </div>
                  <div className="meta-field">
                    <label htmlFor="img-r-input">Satır</label>
                    <input
                      id="img-r-input"
                      type="number"
                      min={1}
                      max={issue.rows}
                      className="line-input"
                      value={selectedImage.row + 1}
                      onChange={(e) =>
                        onUpdateImage(selectedImage.id, {
                          row: Math.max(
                            0,
                            Math.min(
                              issue.rows - 1,
                              (Number(e.target.value) || 1) - 1
                            )
                          ),
                        })
                      }
                    />
                  </div>
                  <div className="meta-field">
                    <label htmlFor="img-c-input">Sütun</label>
                    <input
                      id="img-c-input"
                      type="number"
                      min={1}
                      max={issue.cols}
                      className="line-input"
                      value={selectedImage.col + 1}
                      onChange={(e) =>
                        onUpdateImage(selectedImage.id, {
                          col: Math.max(
                            0,
                            Math.min(
                              issue.cols - 1,
                              (Number(e.target.value) || 1) - 1
                            )
                          ),
                        })
                      }
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'dictionary' && (
          <div className="tab-pane" role="tabpanel">
            <div className="rail-section">
              <div className="section-label-row">
                <div className="option-row">
                  <button
                    type="button"
                    className={`option-text ${
                      dictSource === 'primary' ? 'is-active' : ''
                    }`}
                    onClick={() => setDictSource('primary')}
                  >
                    kelimeler.txt
                  </button>
                  <button
                    type="button"
                    className={`option-text ${
                      dictSource === 'tdk' ? 'is-active' : ''
                    }`}
                    onClick={() => setDictSource('tdk')}
                  >
                    TDK Yedek
                  </button>
                </div>
                <span className="score-readonly">
                  {dictSource === 'primary'
                    ? primaryList.length
                    : tdkList.length}
                </span>
              </div>
              <div className="underline-input-row">
                <IconSearch size={14} className="muted-icon" />
                <input
                  id="dict-search-input"
                  type="text"
                  className="line-input"
                  value={dictQuery}
                  onChange={(e) => setDictQuery(toTurkishUpper(e.target.value))}
                  placeholder="Ara"
                  spellCheck={false}
                />
              </div>
            </div>

            <ul className="candidate-list">
              {dictResults.map((item) => (
                <li key={item.word} className="cand-row">
                  <button
                    type="button"
                    className="cand-main"
                    onClick={() => {
                      if (activeSlot && item.word.length === activeSlot.length) {
                        onFillSlot(activeSlot.id, item.word);
                      }
                    }}
                  >
                    <span className="word-text">{item.word}</span>
                  </button>
                  <span className="score-readonly">{item.score}</span>
                  <button
                    type="button"
                    className="row-remove-btn"
                    aria-label={`${item.word} hariç tut`}
                    onClick={() => onExcludeWord(item.word)}
                  >
                    <IconClose size={12} />
                  </button>
                </li>
              ))}
            </ul>

            {issue.excludedWords.length > 0 && (
              <div className="rail-section">
                <div className="section-label">Hariç</div>
                <div className="option-row option-row-wrap">
                  {issue.excludedWords.map((w) => (
                    <button
                      key={w}
                      type="button"
                      className="text-link-subtle"
                      onClick={() => onRestoreExcludedWord(w)}
                    >
                      {w} ×
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
