
export interface FormData {
  // Section 1: Reference (Mandatory for Experienced)
  reportingManagerName: string;
  reportingManagerTitle: string;
  reportingManagerPhone: string;
  reportingManagerEmail: string;
  reportingHRName: string;
  reportingHRTitle: string;
  reportingHREmail: string;
  reportingHRPhone: string;

  // Section 2: Candidate Details
  applyingRole: string;
  currentCTC: string;
  expectedSalary: string;
  resume: File | null;
  linkedinProfile: string;
  totalExperience: string;
  totalInternships: string; 

  // Section 3: Role-Specific (Dynamic)
  roleSpecificNote: string;
  roleSpecificFile: File | null;

  // Section 4: Role Fit & Compliance
  locationConfirmation: 'yes' | 'no' | '';
  scheduleConfirmation: 'yes' | 'no' | '';
}

export interface ValidationErrors {
  [key: string]: string;
}
