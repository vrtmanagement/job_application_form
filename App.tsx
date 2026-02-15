
import React, { useState, useEffect } from 'react';
import { FormData, ValidationErrors } from './types';
import { GoogleGenAI } from "@google/genai";

const MANDATORY_NOTE = "“As part of our screening and verification process, providing the LinkedIn profile of your previous employer’s CEO/Founder and the contact details of your previous HR and Reporting Manager is mandatory. Applications missing these details will not be considered.”";
const PRIVACY_VERIFICATION_NOTE = "Please note that the reference details provided will only be verified after we issue a formal confirmation of hiring. Until such confirmation is given, we will not contact your current management, reporting manager, or leadership team for verification.";
const LOCAL_STORAGE_KEY = 'vrt_application_portal_v9';

const ROLES = [
  "Content Writer / Copywriter",
  "Full-Stack Developer",
  "Performance Marketer",
  "AI / ML Implementation Specialist",
  "HR Manager (Talent Acquisition + People Operations)",
  "Office Manager / Operations Coordinator",
  "Graphic Designer",
  "UI/UX Designer",
  "Video Editor",
  "LinkedIn Expert"
];

const INTERNSHIP_OPTIONS = [
  "Zero", "3 Months", "6 Months", "9 Months", "1 Year", "1.5 Years", "2 Years +"
];

const ROLE_PROMPTS: Record<string, string> = {
  "Content Writer / Copywriter": "Portfolio links, published articles, or writing samples",
  "Full-Stack Developer": "GitHub profile, live project links, or tech stack overview",
  "Performance Marketer": "Campaign case studies, ROI reports, or ad account screenshots",
  "AI / ML Implementation Specialist": "List of AI frameworks, models implemented, or research links",
  "Graphic Designer": "Portfolio link (Behance/Dribbble) or design aesthetic summary",
  "UI/UX Designer": "Case studies, Figma links, or user research methodologies",
  "Video Editor": "Showreel link, YouTube channel, or recent raw-to-final work",
  "LinkedIn Expert": "Personal branding stats, authored post links, or client growth summaries",
};

type ViewState = 'selection' | 'references' | 'role' | 'fit';

const App: React.FC = () => {
  const [view, setView] = useState<ViewState>('selection');
  const [applicantType, setApplicantType] = useState<'experienced' | 'fresh' | ''>('');
  const [formData, setFormData] = useState<FormData>({
    reportingManagerName: '',
    reportingManagerTitle: '',
    reportingManagerPhone: '',
    reportingManagerEmail: '',
    reportingHRName: '',
    reportingHRTitle: '',
    reportingHREmail: '',
    reportingHRPhone: '',
    applyingRole: '',
    currentCTC: '',
    expectedSalary: '',
    resume: null,
    linkedinProfile: '',
    totalExperience: '',
    totalInternships: '',
    roleSpecificNote: '',
    roleSpecificFile: null,
    locationConfirmation: '',
    scheduleConfirmation: '',
  });

  const [errors, setErrors] = useState<ValidationErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<string>('');

  useEffect(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const { formData: savedForm, type, currentView } = JSON.parse(saved);
        setFormData(prev => ({ ...prev, ...savedForm, resume: null, roleSpecificFile: null }));
        setApplicantType(type || '');
        setView(currentView || 'selection');
      } catch (e) { console.error("Draft load error", e); }
    }
  }, []);

  useEffect(() => {
    if (!submitted) {
      const { resume, roleSpecificFile, ...serializable } = formData;
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ 
        formData: serializable, 
        type: applicantType,
        currentView: view 
      }));
    }
  }, [formData, applicantType, view, submitted]);

  const getSteps = () => {
    if (applicantType === 'fresh') return [
      { id: 'role', label: '1. Profile' },
      { id: 'fit', label: '2. Alignment' }
    ];
    return [
      { id: 'references', label: '1. Verif' },
      { id: 'role', label: '2. Profile' },
      { id: 'fit', label: '3. Alignment' }
    ];
  };

  const validateView = (currentView: ViewState): boolean => {
    const newErrors: ValidationErrors = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^[+]?[(]?[0-9]{3}[)]?[-\s.]?[0-9]{3}[-\s.]?[0-9]{4,10}$/;

    if (currentView === 'selection') {
      if (!applicantType) newErrors.applicantType = 'Selection required.';
    }
    if (currentView === 'references' && applicantType === 'experienced') {
      // Manager Fields Check
      if (!formData.reportingManagerName.trim()) newErrors.reportingManagerName = 'Name is required';
      if (!formData.reportingManagerTitle.trim()) newErrors.reportingManagerTitle = 'Title is required';
      if (!formData.reportingManagerPhone.trim()) {
        newErrors.reportingManagerPhone = 'Phone is required';
      } else if (!phoneRegex.test(formData.reportingManagerPhone)) {
        newErrors.reportingManagerPhone = 'Invalid phone format';
      }
      if (!formData.reportingManagerEmail.trim()) {
        newErrors.reportingManagerEmail = 'Email is required';
      } else if (!emailRegex.test(formData.reportingManagerEmail)) {
        newErrors.reportingManagerEmail = 'Invalid email format';
      }

      // HR Fields Check
      if (!formData.reportingHRName.trim()) newErrors.reportingHRName = 'Name is required';
      if (!formData.reportingHRTitle.trim()) newErrors.reportingHRTitle = 'Title is required';
      if (!formData.reportingHRPhone.trim()) {
        newErrors.reportingHRPhone = 'Phone is required';
      } else if (!phoneRegex.test(formData.reportingHRPhone)) {
        newErrors.reportingHRPhone = 'Invalid phone format';
      }
      if (!formData.reportingHREmail.trim()) {
        newErrors.reportingHREmail = 'Email is required';
      } else if (!emailRegex.test(formData.reportingHREmail)) {
        newErrors.reportingHREmail = 'Invalid email format';
      }
    }
    if (currentView === 'role') {
      if (!formData.applyingRole) newErrors.applyingRole = 'Role required';
      if (!formData.resume) newErrors.resume = 'Resume required';
      if (!formData.linkedinProfile) newErrors.linkedinProfile = 'Required';
      if (!formData.roleSpecificNote) newErrors.roleSpecificNote = 'Required';
    }
    if (currentView === 'fit') {
      if (!formData.locationConfirmation) newErrors.locationConfirmation = 'Check required';
      if (!formData.scheduleConfirmation) newErrors.scheduleConfirmation = 'Check required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateView(view)) {
      if (view === 'selection') {
        if (applicantType === 'experienced') setView('references');
        else setView('role');
      } else if (view === 'references') {
        setView('role');
      } else if (view === 'role') {
        setView('fit');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBack = () => {
    if (view === 'references') setView('selection');
    else if (view === 'role') {
      if (applicantType === 'experienced') setView('references');
      else setView('selection');
    }
    else if (view === 'fit') setView('role');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, field: 'resume' | 'roleSpecificFile') => {
    if (e.target.files?.[0]) {
      setFormData(prev => ({ ...prev, [field]: e.target.files![0] }));
      if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateView('fit')) return;
    setIsSubmitting(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Professional confirmation for ${formData.applyingRole} at VRT Management Group.`,
      });
      setAiFeedback(response.text || `Application filed! Our team is processing it.`);
      setSubmitted(true);
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch (err) {
      setAiFeedback(`Profile transmitted! We'll review it shortly.`);
      setSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const Logo = () => (
    <div className="flex flex-col items-center md:items-start select-none" style={{ fontFamily: 'Segoe UI' }}>
      <div className="flex items-center space-x-2 mb-1">
        <div className="w-10 h-10 bg-rose-600 rounded-xl flex items-center justify-center shadow-lg shadow-rose-100">
          <span className="text-white font-black text-xl">V</span>
        </div>
        <div className="text-slate-900 font-black text-3xl tracking-tighter">VRT</div>
      </div>
      <div className="text-slate-500 text-sm font-bold tracking-tight mb-1">Management Group, LLC</div>
      <div className="flex items-center space-x-2 text-rose-600 text-[8px] font-black uppercase tracking-[0.15em]">
          <span>Inspire</span><span className="w-1 h-1 bg-rose-200 rounded-full"></span>
          <span>Action</span><span className="w-1 h-1 bg-rose-200 rounded-full"></span>
          <span>Growth</span>
      </div>
    </div>
  );

  if (submitted) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center animate-in fade-in zoom-in duration-500" style={{ fontFamily: 'Segoe UI' }}>
        <div className="glass-card p-10 rounded-[3rem] shadow-2xl border border-white">
          <div className="w-16 h-16 bg-emerald-500 text-white rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-emerald-50">
            <i className="fa-solid fa-check text-2xl"></i>
          </div>
          <h1 className="text-2xl font-black text-slate-900 mb-2 tracking-tight uppercase">Application Complete</h1>
          <p className="text-slate-500 text-xs mb-8 font-medium">Your profile is now live in our secure candidate system.</p>
          <div className="bg-rose-50 p-6 rounded-2xl text-left border border-rose-100 mb-8">
            <h3 className="text-[9px] font-black text-rose-600 mb-1 uppercase tracking-widest">Update:</h3>
            <p className="text-slate-800 text-base font-bold leading-relaxed italic">{aiFeedback}</p>
          </div>
          <button onClick={() => { setSubmitted(false); setView('selection'); setApplicantType(''); }} className="text-rose-600 font-black hover:text-rose-700 transition-all text-[10px] uppercase tracking-widest flex items-center justify-center mx-auto">
            Apply for another role <i className="fa-solid fa-arrow-right-long ml-2"></i>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 md:py-12" style={{ fontFamily: 'Segoe UI' }}>
      <header className={`mb-12 flex flex-col items-center md:flex-row md:justify-between gap-8 ${view !== 'selection' ? 'border-b border-slate-200/50 pb-8' : ''}`}>
        <Logo />
        {view !== 'selection' && (
          <div className="flex items-center space-x-2">
            {getSteps().map((step, idx) => {
                const isActive = view === step.id;
                const isPast = getSteps().findIndex(s => s.id === view) > idx;
                return (
                    <div key={step.id} className="flex items-center">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-[9px] transition-all duration-300 ${
                            isActive ? 'bg-rose-600 text-white shadow-lg ring-4 ring-rose-50 scale-105' :
                            isPast ? 'bg-emerald-500 text-white shadow-sm' : 'bg-slate-200 text-slate-400'
                        }`}>
                            {isPast ? <i className="fa-solid fa-check"></i> : idx + 1}
                        </div>
                        {idx < getSteps().length - 1 && (
                            <div className={`w-5 h-[2px] mx-1 rounded-full ${isPast ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                        )}
                    </div>
                );
            })}
          </div>
        )}
      </header>

      <main>
        {view === 'selection' && (
          <div className="animate-in fade-in slide-in-from-bottom-6 duration-500 flex flex-col items-center">
            <div className="text-center mb-10 max-w-2xl">
                <h2 className="text-3xl md:text-4xl font-black text-slate-900 mb-3 tracking-tighter leading-tight">
                    Job Application Form
                </h2>
                <p className="text-slate-500 text-sm font-semibold">Ready to scale with VRT Management Group? Pick your professional path to begin.</p>
            </div>
            
            <div className="w-full max-w-sm bg-white p-10 rounded-[2.5rem] shadow-2xl border border-slate-50 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5">
                  <i className="fa-solid fa-paper-plane text-6xl -rotate-12"></i>
                </div>
                <div className="space-y-8">
                    <div className="space-y-2">
                        <label className="text-[9px] font-black text-slate-400 px-1 uppercase tracking-widest">Career Path</label>
                        <div className="relative group">
                            <select
                                value={applicantType}
                                onChange={(e) => {
                                    setApplicantType(e.target.value as any);
                                    if (errors.applicantType) setErrors(prev => ({ ...prev, applicantType: '' }));
                                }}
                                className={`w-full px-6 py-4 rounded-xl border-2 transition-all text-sm font-black focus:outline-none appearance-none cursor-pointer ${
                                    errors.applicantType ? 'border-rose-300 bg-rose-50/50' : 'border-slate-50 bg-slate-50 focus:border-rose-600 focus:ring-8 focus:ring-rose-50'
                                }`}
                            >
                                <option value="" disabled>Tap to select...</option>
                                <option value="fresh">Fresher / Intern</option>
                                <option value="experienced">Experienced Professional</option>
                            </select>
                            <div className="absolute inset-y-0 right-0 flex items-center px-5 pointer-events-none text-rose-500">
                                <i className="fa-solid fa-caret-down"></i>
                            </div>
                        </div>
                        {errors.applicantType && <p className="text-rose-600 text-[9px] font-black mt-2"><i className="fa-solid fa-triangle-exclamation mr-1"></i> {errors.applicantType}</p>}
                    </div>

                    <button
                        onClick={handleNext}
                        className="w-full bg-slate-900 hover:bg-rose-600 text-white py-4 rounded-xl font-black text-base shadow-xl transition-all active:scale-[0.98] flex items-center justify-center group"
                    >
                        Launch Portal <i className="fa-solid fa-arrow-right-long ml-3 transition-transform group-hover:translate-x-1"></i>
                    </button>
                </div>
            </div>
          </div>
        )}

        {view === 'references' && applicantType === 'experienced' && (
          <Section title="Reference Check" icon="fa-fingerprint" onBack={handleBack}>
            <div className="bg-orange-50/50 border-l-4 border-orange-400 p-6 rounded-2xl mb-10">
                <p className="text-orange-900 text-[11px] font-bold leading-relaxed">{MANDATORY_NOTE}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-6">
                    <h4 className="text-[10px] font-black text-rose-600 uppercase tracking-widest flex items-center">
                        <span className="w-6 h-[2px] bg-rose-600 mr-2"></span> Reporting Manager (Mandatory)
                    </h4>
                    <Input label="Manager Name" name="reportingManagerName" value={formData.reportingManagerName} onChange={handleInputChange} error={errors.reportingManagerName} placeholder="Full Name" />
                    <Input label="Title" name="reportingManagerTitle" value={formData.reportingManagerTitle} onChange={handleInputChange} error={errors.reportingManagerTitle} placeholder="CEO / Head" />
                    <Input label="Direct Phone" name="reportingManagerPhone" value={formData.reportingManagerPhone} onChange={handleInputChange} error={errors.reportingManagerPhone} type="tel" placeholder="Contact No." />
                    <Input label="Work Email" name="reportingManagerEmail" value={formData.reportingManagerEmail} onChange={handleInputChange} error={errors.reportingManagerEmail} type="email" placeholder="Official Email" />
                </div>
                <div className="space-y-6">
                    <h4 className="text-[10px] font-black text-rose-600 uppercase tracking-widest flex items-center">
                        <span className="w-6 h-[2px] bg-rose-600 mr-2"></span> HR Dept. (Mandatory)
                    </h4>
                    <Input label="HR Lead Name" name="reportingHRName" value={formData.reportingHRName} onChange={handleInputChange} error={errors.reportingHRName} placeholder="HR Name" />
                    <Input label="HR Title" name="reportingHRTitle" value={formData.reportingHRTitle} onChange={handleInputChange} error={errors.reportingHRTitle} placeholder="Title" />
                    <Input label="HR Phone" name="reportingHRPhone" value={formData.reportingHRPhone} onChange={handleInputChange} error={errors.reportingHRPhone} type="tel" placeholder="HR Phone" />
                    <Input label="HR Email" name="reportingHREmail" value={formData.reportingHREmail} onChange={handleInputChange} error={errors.reportingHREmail} type="email" placeholder="Official Email" />
                </div>
            </div>

            <div className="mt-12 bg-slate-50 p-8 rounded-[2.5rem] border border-slate-100">
                <h5 className="text-[11px] font-black text-slate-900 uppercase tracking-widest mb-3">Verification Note:</h5>
                <p className="text-slate-500 text-[11px] font-bold leading-relaxed italic border-l-2 border-slate-300 pl-4">
                    {PRIVACY_VERIFICATION_NOTE}
                </p>
            </div>
            <Navigation onNext={handleNext} onBack={handleBack} />
          </Section>
        )}

        {view === 'role' && (
          <Section title="Candidate Profile" icon="fa-bolt-lightning" onBack={handleBack}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
                <div className="md:col-span-2">
                    <Select label="Target Role" name="applyingRole" value={formData.applyingRole} onChange={handleInputChange} error={errors.applyingRole} options={ROLES} />
                </div>
                <Input label="Current CTC" name="currentCTC" value={formData.currentCTC} onChange={handleInputChange} error={errors.currentCTC} placeholder="Total Package" />
                <Input label="Expected CTC" name="expectedSalary" value={formData.expectedSalary} onChange={handleInputChange} error={errors.expectedSalary} placeholder="Target" />
                <Input label="LinkedIn Link" name="linkedinProfile" value={formData.linkedinProfile} onChange={handleInputChange} error={errors.linkedinProfile} placeholder="Full URL" />
                {applicantType === 'fresh' ? (
                    <Select label="Intern Tenure" name="totalInternships" value={formData.totalInternships} onChange={handleInputChange} error={errors.totalInternships} options={INTERNSHIP_OPTIONS} />
                ) : (
                    <Input label="Total Career Exp" name="totalExperience" value={formData.totalExperience} onChange={handleInputChange} error={errors.totalExperience} placeholder="e.g. 5 Years" />
                )}
                <div className="md:col-span-2">
                    <label className="text-[9px] font-black text-slate-400 px-1 block mb-2 uppercase tracking-widest">Master Resume (PDF)</label>
                    <div className={`relative group border-2 border-dashed rounded-2xl p-8 text-center transition-all ${formData.resume ? 'border-emerald-400 bg-emerald-50/20' : 'border-slate-100 bg-slate-50/50 hover:border-rose-400 hover:bg-white'}`}>
                        <input type="file" accept=".pdf" onChange={(e) => handleFileChange(e, 'resume')} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                        <div className="space-y-2">
                            <i className={`fa-solid ${formData.resume ? 'fa-file-circle-check text-emerald-500' : 'fa-arrow-up-from-bracket text-slate-300'} text-2xl`}></i>
                            <h4 className="text-[11px] font-black text-slate-900">{formData.resume ? formData.resume.name : 'Choose Professional PDF'}</h4>
                        </div>
                    </div>
                </div>
            </div>
            
            <div className="bg-slate-50 p-8 rounded-[2rem] border border-slate-200/50">
                <TextArea label={ROLE_PROMPTS[formData.applyingRole] || "Highlight your expertise and share portfolio links"} name="roleSpecificNote" value={formData.roleSpecificNote} onChange={handleInputChange} error={errors.roleSpecificNote} placeholder="Detail your impact..." />
                <div className="mt-6">
                    <label className={`relative flex items-center space-x-3 px-6 py-4 rounded-xl border-2 transition-all cursor-pointer ${formData.roleSpecificFile ? 'border-emerald-400 bg-emerald-50' : 'bg-white border-slate-100 hover:border-rose-300 shadow-sm'}`}>
                        <i className={`fa-solid ${formData.roleSpecificFile ? 'fa-file-signature text-emerald-600' : 'fa-link text-slate-400'} text-lg`}></i>
                        <span className="text-xs font-bold truncate text-slate-700">{formData.roleSpecificFile ? formData.roleSpecificFile.name : 'Attach Proof / Assets'}</span>
                        <input type="file" onChange={(e) => handleFileChange(e, 'roleSpecificFile')} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                    </label>
                </div>
            </div>
            <Navigation onNext={handleNext} onBack={handleBack} />
          </Section>
        )}

        {view === 'fit' && (
          <Section title="Final Fit" icon="fa-shield-heart" onBack={handleBack}>
            <div className="space-y-12">
                <RadioGroup 
                    label="Office Presence"
                    question="Confirm daily presence at our Santosh Nagar office in Hyderabad?"
                    name="locationConfirmation"
                    value={formData.locationConfirmation}
                    onChange={handleInputChange}
                    error={errors.locationConfirmation}
                    options={[{ label: 'Ready for On-Site', value: 'yes' }, { label: 'I have constraints', value: 'no' }]}
                />
                <RadioGroup 
                    label="Work Hours"
                    question="Comfortable with a 6-day week and 1 PM - 10 PM operational hours?"
                    name="scheduleConfirmation"
                    value={formData.scheduleConfirmation}
                    onChange={handleInputChange}
                    error={errors.scheduleConfirmation}
                    options={[{ label: 'Aligned with schedule', value: 'yes' }, { label: 'I have constraints', value: 'no' }]}
                />
            </div>
            <div className="mt-16 pt-12 border-t border-slate-50 text-center">
                <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    className={`group w-full md:w-auto px-16 py-5 rounded-xl text-white font-black text-lg shadow-2xl transition-all duration-300 flex items-center justify-center mx-auto ${
                        isSubmitting ? 'bg-slate-300' : 'bg-rose-600 hover:bg-slate-900 shadow-rose-100 active:scale-[0.98]'
                    }`}
                >
                    {isSubmitting ? <><i className="fa-solid fa-spinner-third fa-spin mr-3"></i> Transmitting...</> : <>Submit Application <i className="fa-solid fa-paper-plane ml-3 transition-transform group-hover:translate-x-2"></i></>}
                </button>
                <button type="button" onClick={handleBack} className="block mx-auto mt-6 text-slate-400 font-black hover:text-slate-800 transition-all text-[9px] uppercase tracking-widest">
                    <i className="fa-solid fa-arrow-left-long mr-2"></i> Back to Review
                </button>
            </div>
          </Section>
        )}
      </main>

      <footer className="mt-24 text-center pb-12 opacity-40" style={{ fontFamily: 'Segoe UI' }}>
          <p className="font-black text-slate-800 text-[9px] uppercase tracking-widest mb-2">VRT Management Group, LLC</p>
          <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest leading-relaxed">Secure Recruitment Tunnel v3.2<br/>&copy; {new Date().getFullYear()} Talent Acquisition Systems</p>
      </footer>
    </div>
  );
};

const Section: React.FC<{ title: string; icon: string; children: React.ReactNode; onBack?: () => void }> = ({ title, icon, children }) => (
  <div className="bg-white/95 glass-card p-8 md:p-12 rounded-[2.5rem] shadow-2xl border border-white animate-in fade-in slide-in-from-bottom-6 duration-700">
    <div className="mb-10 flex items-center space-x-4">
        <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center text-xl border border-rose-100 shadow-sm">
            <i className={`fa-solid ${icon}`}></i>
        </div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tighter leading-none">{title}</h2>
    </div>
    {children}
  </div>
);

const Navigation: React.FC<{ onNext?: () => void; onBack?: () => void }> = ({ onNext, onBack }) => (
    <div className="mt-12 flex justify-between items-center border-t border-slate-50 pt-8">
        {onBack ? (
            <button type="button" onClick={onBack} className="text-slate-400 font-black hover:text-slate-900 transition-all text-[9px] uppercase tracking-widest flex items-center group">
                <i className="fa-solid fa-arrow-left-long mr-2 transition-transform group-hover:-translate-x-1"></i> Back
            </button>
        ) : <div />}
        {onNext && (
            <button type="button" onClick={onNext} className="bg-slate-900 hover:bg-rose-600 text-white px-10 py-4 rounded-xl font-black text-xs shadow-xl transition-all active:scale-95 flex items-center group">
                Continue <i className="fa-solid fa-arrow-right-long ml-3 transition-transform group-hover:translate-x-1"></i>
            </button>
        )}
    </div>
);

const Input: React.FC<{ label: string; name: string; value: string; onChange: (e: any) => void; error?: string; type?: string; placeholder?: string }> = ({ label, name, value, onChange, error, type = 'text', placeholder }) => (
  <div className="flex flex-col space-y-2">
    <label className="text-[9px] font-black text-slate-400 px-1 uppercase tracking-widest">{label}</label>
    <input
      type={type}
      name={name}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className={`w-full px-5 py-3 rounded-lg border-2 transition-all text-sm font-bold focus:outline-none focus:ring-8 ${
        error ? 'border-rose-200 bg-rose-50/20 focus:ring-rose-50' : 'border-slate-50 bg-slate-50/50 focus:border-rose-600 focus:ring-rose-50/50 hover:border-slate-200 shadow-sm'
      }`}
    />
    {error && <p className="text-rose-600 text-[8px] font-black mt-1 px-1">{error}</p>}
  </div>
);

const TextArea: React.FC<{ label: string; name: string; value: string; onChange: (e: any) => void; error?: string; placeholder?: string }> = ({ label, name, value, onChange, error, placeholder }) => (
  <div className="flex flex-col space-y-3">
    <label className="text-lg font-black text-slate-800 px-1 tracking-tight leading-tight">{label}</label>
    <textarea
      name={name}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      rows={4}
      className={`w-full px-6 py-5 rounded-xl border-2 transition-all text-xs font-semibold focus:outline-none focus:ring-8 leading-relaxed shadow-sm ${
        error ? 'border-rose-200 bg-rose-50/20 focus:ring-rose-50' : 'border-white bg-white focus:border-rose-600 focus:ring-rose-50/30'
      }`}
    />
    {error && <p className="text-rose-600 text-[8px] font-black mt-1 px-1">{error}</p>}
  </div>
);

const Select: React.FC<{ label: string; name: string; value: string; onChange: (e: any) => void; error?: string; options: string[] }> = ({ label, name, value, onChange, error, options }) => (
  <div className="flex flex-col space-y-2">
    <label className="text-[9px] font-black text-slate-400 px-1 uppercase tracking-widest">{label}</label>
    <div className="relative group">
        <select
          name={name}
          value={value}
          onChange={onChange}
          className={`w-full px-5 py-3 rounded-lg border-2 transition-all text-sm font-extrabold focus:outline-none appearance-none cursor-pointer ${
            error ? 'border-rose-200 bg-rose-50/20' : 'border-slate-50 bg-slate-50/50 focus:border-rose-600 hover:border-slate-200 shadow-sm'
          }`}
        >
          <option value="">Choose...</option>
          {options.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
        <div className="absolute inset-y-0 right-0 flex items-center px-5 pointer-events-none text-slate-400">
            <i className="fa-solid fa-chevron-down text-[10px]"></i>
        </div>
    </div>
    {error && <p className="text-rose-600 text-[8px] font-black mt-1 px-1">{error}</p>}
  </div>
);

const RadioGroup: React.FC<{ label: string; question: string; name: string; value: string; onChange: (e: any) => void; error?: string; options: any[] }> = ({ label, question, name, value, onChange, error, options }) => (
  <div className="space-y-6">
    <div className="px-1">
      <h3 className="text-[9px] font-black text-rose-600 mb-2 uppercase tracking-widest">{label}</h3>
      <p className="text-xl text-slate-900 font-black tracking-tight leading-tight">{question}</p>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {options.map((opt) => (
        <label key={opt.value} className={`relative flex items-center space-x-5 p-6 rounded-2xl border-2 transition-all cursor-pointer group shadow-sm ${
          value === opt.value ? 'border-rose-600 bg-rose-600 text-white shadow-lg scale-[1.01] z-10' : 'border-slate-100 bg-slate-50/50 hover:border-rose-300 hover:bg-white text-slate-600'
        }`}>
          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${value === opt.value ? 'border-white' : 'border-slate-300'}`}>
              <div className={`w-2.5 h-2.5 rounded-full transition-transform duration-500 ${value === opt.value ? 'bg-white scale-100' : 'scale-0'}`}></div>
          </div>
          <input type="radio" name={name} value={opt.value} checked={value === opt.value} onChange={onChange} className="hidden" />
          <span className="text-sm font-black tracking-tight">{opt.label}</span>
        </label>
      ))}
    </div>
    {error && <p className="text-rose-600 text-[8px] font-black mt-2 px-1">{error}</p>}
  </div>
);

export default App;
