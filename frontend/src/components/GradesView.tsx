import { useEffect, useState, useMemo } from 'react';
import { useAuth } from '../store/auth';
import api from '../api/client';
import { toast } from '../utils';
import { Modal } from './Modal';
import { connectRealtime } from '../realtime';

interface Quiz {
  name: string;
  score: number;
  max: number;
}

interface GradeRecord {
  id: number;
  student_id: string;
  student_name: string;
  subject: string;
  section: string;
  attendance_score: number;
  recitation_score: number;
  quizzes_data: string;
  activities_score: number;
  exam_score: number;
  percentage_score: number;
  final_grade: number;
  remarks: string;
  professor_name?: string;
  credit_units?: number;
  quiz_percentage?: number;
  breakdown?: Record<string, { raw: number | string; percentage: number }>;
}

export function GradesView() {
  const { user } = useAuth();
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSubject, setFilterSubject] = useState('All Subjects');
  const [filterSection, setFilterSection] = useState('All Sections');
  const [activeTab, setActiveTab] = useState<'detailed' | 'gwa'>('detailed');
  const [studentSummary, setStudentSummary] = useState<any>(null);
  const [weights, setWeights] = useState({ att: 10, rec: 10, quiz: 20, act: 20, exam: 40 });
  
  // State for temporary input changes
  const [displayData, setDisplayData] = useState<GradeRecord[]>([]);
  
  const [quizModal, setQuizModal] = useState({ open: false, studentId: '', subject: '', quizzes: [] as Quiz[] });

  const isManager = user?.role === 'admin' || user?.role === 'registrar';
  const isStudent = user?.role === 'student';

  useEffect(() => {
    fetchGrades();
    fetchWeights();
    const socket = connectRealtime((message) => {
      if (['grade_updated', 'submission_graded', 'attendance_updated'].includes(message.event)) fetchGrades();
    });
    return () => socket?.close();
  }, [user?.id]);

  useEffect(() => {
    setDisplayData(grades);
  }, [grades]);

  const fetchGrades = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(isStudent ? '/grades/my' : '/grades');
      if (isStudent) {
        setStudentSummary(data.data);
        setGrades(data.data.items || []);
      } else {
        setGrades(data.data || []);
      }
    } catch (e) {
      toast('Failed to load grades', 'error', 'fa-times-circle');
    } finally {
      setLoading(false);
    }
  };

  const fetchWeights = async () => {
    try {
      const { data } = await api.get('/grades/weights');
      if (data.success) {
        setWeights({
          att: data.data.attendance_weight,
          rec: data.data.recitation_weight,
          quiz: data.data.quizzes_weight,
          act: data.data.activities_weight,
          exam: data.data.exams_weight,
        });
      }
    } catch (e) {}
  };

  const handleUpdateInput = (studentId: string, subject: string, field: keyof GradeRecord, value: string) => {
    if (isManager) return;
    setDisplayData(prev => prev.map(g => {
      if (g.student_id === studentId && g.subject === subject) {
        return { ...g, [field]: value === '' ? 0 : Number(value) };
      }
      return g;
    }));
  };

  const handleSave = async (studentId: string, subject: string) => {
    if (isManager) return;
    const record = displayData.find(g => g.student_id === studentId && g.subject === subject);
    if (!record) return;

    try {
      await api.post('/grades', {
        student_id: record.student_id,
        subject: record.subject,
        section: record.section,
        attendance_score: record.attendance_score,
        recitation_score: record.recitation_score,
        quizzes_data: record.quizzes_data,
        activities_score: record.activities_score,
        exam_score: record.exam_score
      });
      fetchGrades(); 
    } catch (e) {
      toast('Error saving grade', 'error', 'fa-times-circle');
    }
  };

  const handleQuizUpdate = async (updatedQuizzes: Quiz[]) => {
    if (isManager) return;
    const qData = JSON.stringify(updatedQuizzes);
    const record = displayData.find(g => g.student_id === quizModal.studentId && g.subject === quizModal.subject);
    if (!record) return;

    try {
      await api.post('/grades', {
        student_id: record.student_id,
        subject: record.subject,
        section: record.section,
        attendance_score: record.attendance_score,
        recitation_score: record.recitation_score,
        quizzes_data: qData,
        activities_score: record.activities_score,
        exam_score: record.exam_score
      });
      setQuizModal({ ...quizModal, open: false });
      fetchGrades();
    } catch (e) {
      toast('Error saving quizzes', 'error', 'fa-times-circle');
    }
  };

  const isOverLimit = (val: any, limit: number) => Number(val) > limit;
  const isNegative = (val: any) => Number(val) < 0;

  const calculatePercentage = (att: number, rec: number, quizPerc: number, act: number, e: number) => {
    const attScore = (Number(att) / 100) * weights.att;
    const recScore = (Number(rec) / 100) * weights.rec; 
    const quizScore = (Number(quizPerc) / 100) * weights.quiz;
    const actScore = (Number(act) / 100) * weights.act;
    const examScore = (Number(e) / 100) * weights.exam;
    
    const totalWeight = weights.att + weights.rec + weights.quiz + weights.act + weights.exam || 100;
    return (attScore + recScore + quizScore + actScore + examScore) / (totalWeight / 100);
  };

  const calculatePHGrade = (p: number) => {
    if (p >= 97) return 1.00;
    if (p >= 94) return 1.25;
    if (p >= 91) return 1.50;
    if (p >= 88) return 1.75;
    if (p >= 85) return 2.00;
    if (p >= 82) return 2.25;
    if (p >= 79) return 2.50;
    if (p >= 76) return 2.75;
    if (p >= 75) return 3.00;
    if (p >= 70) return 4.00;
    return 5.00;
  };

  const filteredGrades = displayData.filter(g => {
    const matchSearch = (g.student_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        g.student_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        g.subject.toLowerCase().includes(searchTerm.toLowerCase());
    const matchSub = filterSubject === 'All Subjects' || g.subject === filterSubject;
    const matchSec = filterSection === 'All Sections' || g.section === filterSection;
    return matchSearch && matchSub && matchSec;
  });

  const subjects = useMemo(() => ['All Subjects', ...Array.from(new Set(grades.map(g => g.subject)))], [grades]);
  const sections = useMemo(() => ['All Sections', ...Array.from(new Set(grades.map(g => g.section)))], [grades]);

  // Group by Student for GWA Summary
  const studentGWAs = useMemo(() => {
    const studentData = new Map<string, { name: string, scores: number[], section: string, subjects: string[] }>();
    
    grades.forEach(g => {
      if (g.final_grade > 0) {
        if (!studentData.has(g.student_id)) {
          studentData.set(g.student_id, { name: g.student_name, scores: [], section: g.section, subjects: [] });
        }
        const s = studentData.get(g.student_id)!;
        s.scores.push(g.final_grade);
        s.subjects.push(g.subject);
      }
    });
    
    return Array.from(studentData.entries()).map(([id, data]) => {
      const avg = data.scores.reduce((a, b) => a + b, 0) / data.scores.length;
      return {
        id,
        name: data.name,
        section: data.section,
        gwa: avg.toFixed(2),
        subjectCount: data.subjects.length,
        subjects: data.subjects.join(', ')
      };
    }).filter(s => {
      const matchSearch = s.name.toLowerCase().includes(searchTerm.toLowerCase()) || s.id.toLowerCase().includes(searchTerm.toLowerCase());
      const matchSec = filterSection === 'All Sections' || s.section === filterSection;
      return matchSearch && matchSec;
    });
  }, [grades, searchTerm, filterSection]);

  if (isStudent) {
    const items = displayData;
    return (
      <div className="fade-in">
        <div className="page-header" style={{ marginBottom: '24px' }}>
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, margin: '0 0 4px' }}>My Grades</h2>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>Personal grade breakdown, weighted average, and PH numerical equivalent.</p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
          <button className={`btn-${activeTab === 'detailed' ? 'primary' : 'secondary'}`} style={{ padding: '8px 16px', fontSize: '12px' }} onClick={() => setActiveTab('detailed')}>Subject Breakdown</button>
          <button className={`btn-${activeTab === 'gwa' ? 'primary' : 'secondary'}`} style={{ padding: '8px 16px', fontSize: '12px' }} onClick={() => setActiveTab('gwa')}>GWA Summary</button>
        </div>

        {activeTab === 'gwa' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
            {[
              ['Weighted Percentage', `${studentSummary?.weighted_percentage || 0}%`, '#6366f1'],
              ['Equivalent PH Grade', Number(studentSummary?.ph_equivalent || 0).toFixed(2), '#10b981'],
              ['GWA by Units', Number(studentSummary?.gwa || 0).toFixed(2), '#f59e0b'],
              ['Credit Units', studentSummary?.total_credit_units || 0, '#ec4899'],
            ].map(([label, value, color]) => (
              <div key={label as string} className="card" style={{ padding: 24 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{label}</div>
                <div style={{ fontSize: 34, fontWeight: 900, color: color as string, marginTop: 8 }}>{value as any}</div>
              </div>
            ))}
            <div className="card" style={{ padding: 24, gridColumn: '1 / -1' }}>
              <h3 style={{ fontSize: 15, fontWeight: 800, marginBottom: 14 }}>Included Subjects</h3>
              {items.map(g => (
                <div key={g.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid var(--border)', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)' }}>{g.subject}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{g.credit_units || 3} credit units</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 13, fontWeight: 900, color: 'var(--text-primary)' }}>{Number(g.percentage_score || 0).toFixed(1)}%</div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{Number(g.final_grade || 0).toFixed(2)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
            {items.map(g => {
              const breakdown = g.breakdown || {};
              const rows = [
                ['Attendance', breakdown.attendance?.raw ?? g.attendance_score, breakdown.attendance?.percentage ?? g.attendance_score],
                ['Recitation', breakdown.recitation?.raw ?? g.recitation_score, breakdown.recitation?.percentage ?? g.recitation_score],
                ['Quizzes', g.quiz_percentage ?? 0, g.quiz_percentage ?? 0],
                ['Activities', breakdown.activities?.raw ?? g.activities_score, breakdown.activities?.percentage ?? g.activities_score],
                ['Exams', breakdown.exams?.raw ?? g.exam_score, breakdown.exams?.percentage ?? g.exam_score],
              ];
              return (
                <div key={g.id} className="card" style={{ padding: 22 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 900, color: 'var(--text-primary)' }}>{g.subject}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{g.professor_name} - {g.credit_units || 3} units</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 22, fontWeight: 900, color: Number(g.final_grade) <= 3 ? '#10b981' : '#ef4444' }}>{Number(g.final_grade || 0).toFixed(2)}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{Number(g.percentage_score || 0).toFixed(1)}%</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {rows.map(([label, raw, percentage]) => (
                      <div key={label as string}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                          <span style={{ color: 'var(--text-secondary)' }}>{label as string}</span>
                          <strong style={{ color: 'var(--text-primary)' }}>{typeof raw === 'number' ? Number(raw).toFixed(1) : String(raw)} / {Number(percentage || 0).toFixed(1)}%</strong>
                        </div>
                        <div style={{ height: 7, background: 'var(--bg-surface)', borderRadius: 99, overflow: 'hidden' }}>
                          <div style={{ width: `${Math.min(100, Number(percentage || 0))}%`, height: '100%', background: '#6366f1' }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            {!loading && items.length === 0 && <div className="card" style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>No grades posted yet</div>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="fade-in">
      <div className="page-header" style={{ marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 800, margin: '0 0 4px' }}>Grade Management</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
            {isManager ? 'Audit and review student performance records' : 'Input and manage grades for your assigned sections'}
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
        <button className={`btn-${activeTab === 'detailed' ? 'primary' : 'secondary'}`} style={{ padding: '8px 16px', fontSize: '12px' }} onClick={() => setActiveTab('detailed')}>
          Detailed Subject Grades
        </button>
        <button className={`btn-${activeTab === 'gwa' ? 'primary' : 'secondary'}`} style={{ padding: '8px 16px', fontSize: '12px' }} onClick={() => setActiveTab('gwa')}>
          Overall GWA Summary
        </button>
      </div>

      <div className="card" style={{ padding: '24px' }}>
        <div style={{ marginBottom: '20px', display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
          <div style={{ position: 'relative', width: '260px' }}>
            <i className="fas fa-search" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '12px' }}></i>
            <input className="input" style={{ paddingLeft: '36px', fontSize: '13px' }} placeholder="Search student..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </div>
          
          {activeTab === 'detailed' && (
            <select className="input" style={{ width: '180px', fontSize: '13px' }} value={filterSubject} onChange={e => setFilterSubject(e.target.value)}>
              {subjects.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          )}

          <select className="input" style={{ width: '160px', fontSize: '13px' }} value={filterSection} onChange={e => setFilterSection(e.target.value)}>
            {sections.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          {(filterSubject !== 'All Subjects' || filterSection !== 'All Sections' || searchTerm) && (
            <button className="btn-secondary" style={{ padding: '8px 12px', fontSize: '12px', color: '#ef4444' }} onClick={() => { setFilterSubject('All Subjects'); setFilterSection('All Sections'); setSearchTerm(''); }}>
              Clear Filters
            </button>
          )}
        </div>

        {activeTab === 'detailed' ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left' }}>
                  <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Student</th>
                  <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Subject</th>
                  <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', textAlign: 'center' }}>Att ({weights.att}%)</th>
                  <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', textAlign: 'center' }}>Rec ({weights.rec}%)</th>
                  <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', textAlign: 'center' }}>Quizzes ({weights.quiz}%)</th>
                  <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', textAlign: 'center' }}>Activities ({weights.act}%)</th>
                  <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', textAlign: 'center' }}>Exam ({weights.exam}%)</th>
                  <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', textAlign: 'center' }}>Total %</th>
                  <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', textAlign: 'center' }}>Grade</th>
                  {isManager && <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Professor</th>}
                </tr>
              </thead>
              <tbody>
                {filteredGrades.map(g => {
                  let quizList: Quiz[] = [];
                  try { quizList = JSON.parse(g.quizzes_data); } catch(e) {}
                  const quizPerc = quizList.length > 0 ? quizList.reduce((acc, q) => acc + (q.score/q.max)*100, 0) / quizList.length : 0;
                  const perc = Number(g.percentage_score || calculatePercentage(g.attendance_score, g.recitation_score, quizPerc, g.activities_score, g.exam_score));
                  const final = Number(g.final_grade || calculatePHGrade(perc));

                  return (
                    <tr key={g.id} className="table-row-hover" style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '14px 10px' }}>
                        <div style={{ fontWeight: 700, fontSize: '13px' }}>{g.student_name}</div>
                        <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{g.student_id} · {g.section}</div>
                      </td>
                      <td style={{ padding: '14px 10px' }}>
                        <div style={{ fontSize: '12px', fontWeight: 600 }}>{g.subject}</div>
                      </td>
                      <td style={{ padding: '14px 5px', textAlign: 'center' }}>
                        <input type="number" step="any" className="input" readOnly={isManager}
                          style={{ width: '85px', textAlign: 'center', background: isManager ? '#f8fafc' : 'white', borderColor: (isOverLimit(g.attendance_score, 100) || isNegative(g.attendance_score)) ? '#ef4444' : 'var(--border)' }} 
                          value={g.attendance_score || ''} onChange={e => handleUpdateInput(g.student_id, g.subject, 'attendance_score', e.target.value)} onBlur={() => handleSave(g.student_id, g.subject)} />
                      </td>
                      <td style={{ padding: '14px 5px', textAlign: 'center' }}>
                        <input type="number" step="any" className="input" readOnly={isManager}
                          style={{ width: '85px', textAlign: 'center', background: isManager ? '#f8fafc' : 'white', borderColor: (isOverLimit(g.recitation_score, 100) || isNegative(g.recitation_score)) ? '#ef4444' : 'var(--border)' }} 
                          value={g.recitation_score || ''} onChange={e => handleUpdateInput(g.student_id, g.subject, 'recitation_score', e.target.value)} onBlur={() => handleSave(g.student_id, g.subject)} />
                      </td>
                      <td style={{ padding: '14px 5px', textAlign: 'center' }}>
                        <button className="btn-secondary" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => setQuizModal({ open: true, studentId: g.student_id, subject: g.subject, quizzes: quizList })}>
                          {quizList.length} Quizzes ({quizPerc.toFixed(0)}%)
                        </button>
                      </td>
                      <td style={{ padding: '14px 5px', textAlign: 'center' }}>
                        <input type="number" step="any" className="input" readOnly={isManager}
                          style={{ width: '85px', textAlign: 'center', background: isManager ? '#f8fafc' : 'white', borderColor: (isOverLimit(g.activities_score, 100) || isNegative(g.activities_score)) ? '#ef4444' : 'var(--border)' }} 
                          value={g.activities_score || ''} onChange={e => handleUpdateInput(g.student_id, g.subject, 'activities_score', e.target.value)} onBlur={() => handleSave(g.student_id, g.subject)} />
                      </td>
                      <td style={{ padding: '14px 5px', textAlign: 'center' }}>
                        <input type="number" step="any" className="input" readOnly={isManager}
                          style={{ width: '85px', textAlign: 'center', background: isManager ? '#f8fafc' : 'white', borderColor: (isOverLimit(g.exam_score, 100) || isNegative(g.exam_score)) ? '#ef4444' : 'var(--border)' }} 
                          value={g.exam_score || ''} onChange={e => handleUpdateInput(g.student_id, g.subject, 'exam_score', e.target.value)} onBlur={() => handleSave(g.student_id, g.subject)} />
                      </td>
                      <td style={{ padding: '14px 5px', textAlign: 'center' }}>
                        <span style={{ fontWeight: 700 }}>{perc.toFixed(0)}%</span>
                      </td>
                      <td style={{ padding: '14px 5px', textAlign: 'center' }}>
                        <span style={{ 
                          padding: '4px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 800,
                          background: final <= 3.0 ? '#ecfdf5' : '#fee2e2',
                          color: final <= 3.0 ? '#059669' : '#ef4444'
                        }}>{final.toFixed(2)}</span>
                      </td>
                      {isManager && (
                        <td style={{ padding: '14px 10px', fontSize: '11px', color: 'var(--text-muted)' }}>{g.professor_name}</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left' }}>
                  <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Student</th>
                  <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Section</th>
                  <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', textAlign: 'center' }}>Subjects Combined</th>
                  <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', textAlign: 'center' }}>OVERALL GWA</th>
                  <th style={{ padding: '12px 10px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Summary of Courses</th>
                </tr>
              </thead>
              <tbody>
                {studentGWAs.map(s => (
                  <tr key={s.id} className="table-row-hover" style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '18px 10px' }}>
                      <div style={{ fontWeight: 800, fontSize: '14px' }}>{s.name}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{s.id}</div>
                    </td>
                    <td style={{ padding: '18px 10px' }}>
                      <span style={{ fontWeight: 600 }}>{s.section}</span>
                    </td>
                    <td style={{ padding: '18px 10px', textAlign: 'center' }}>
                      <span style={{ background: '#f1f5f9', padding: '4px 12px', borderRadius: '12px', fontSize: '12px', fontWeight: 700 }}>{s.subjectCount} Subjects</span>
                    </td>
                    <td style={{ padding: '18px 10px', textAlign: 'center' }}>
                      <span style={{ fontSize: '20px', fontWeight: 900, color: '#6366f1' }}>{s.gwa}</span>
                    </td>
                    <td style={{ padding: '18px 10px' }}>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontStyle: 'italic', maxWidth: '300px' }}>{s.subjects}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {quizModal.open && (
        <Modal onClose={() => setQuizModal({ ...quizModal, open: false })} title="Quiz Details" icon="fa-tasks" width={450}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
            {quizModal.quizzes.map((q, i) => (
              <div key={i} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <div style={{ flex: 1, fontSize: '13px', fontWeight: 600 }}>{q.name}</div>
                <input type="number" step="any" className="input" readOnly={isManager} style={{ width: '70px', textAlign: 'center' }} value={q.score} 
                  onChange={e => {
                    const newQuizzes = [...quizModal.quizzes];
                    newQuizzes[i].score = Number(e.target.value);
                    setQuizModal({ ...quizModal, quizzes: newQuizzes });
                  }} />
                <span style={{ color: 'var(--text-muted)' }}>/</span>
                <input type="number" step="any" className="input" readOnly={isManager} style={{ width: '70px', textAlign: 'center' }} value={q.max}
                  onChange={e => {
                    const newQuizzes = [...quizModal.quizzes];
                    newQuizzes[i].max = Number(e.target.value);
                    setQuizModal({ ...quizModal, quizzes: newQuizzes });
                  }} />
              </div>
            ))}
            {!isManager && (
              <button className="btn-secondary" style={{ fontSize: '12px' }} onClick={() => setQuizModal({ ...quizModal, quizzes: [...quizModal.quizzes, { name: `Quiz ${quizModal.quizzes.length + 1}`, score: 0, max: 100 }] })}>
                + Add Quiz
              </button>
            )}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setQuizModal({ ...quizModal, open: false })}>Close</button>
            {!isManager && <button className="btn-primary" onClick={() => handleQuizUpdate(quizModal.quizzes)}>Save Changes</button>}
          </div>
        </Modal>
      )}
    </div>
  );
}
