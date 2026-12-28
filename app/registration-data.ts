import { split, type Row } from "./model";
export const profile =
  "*name:Organisation name|*Type:Organisation type|*Industry|*Activity:Business activity|*Country|*State|*City|Website|*Size:Organisation size|*Contact:Contact person|*Designation|*Email:Business email|*Mobile:Mobile number";
export const profileOptions = {
  Type: split(
    "Corporate house|MSME|Manufacturing organisation|Trading company|Service business|Start-up|Family business|Professional firm|Chartered Accountancy firm|Financial institution|Educational institution|Non-profit institution|International organisation|Other",
  ),
  Size: split("1–10|11–50|51–200|201–1000|1001+"),
};

export const questions = [
  [
    "Tell us about your organisation",
    "Operating history/Under a year/1–5 years/Over 5 years",
    "Primary customers/Businesses/Consumers/Government",
    "Reach/Local/National/Global",
    "Team size/1–10/11–50/51+",
    "Stage/Launching/Established/Expanding",
  ],
  [
    "What would you like to achieve?",
    "Main goal/Grow sales/Stabilise delivery/Build a team",
    "Time horizon/Quarter/Year/Three years",
    "New markets?/Yes/No",
    "Target region/Domestic/International",
    "Growth priority/People/Systems/Capital",
  ],
  [
    "What challenges are you facing?",
    "Challenges",
    "Bottleneck/Staff/Finance/Processes",
    "Urgency/Immediate/This quarter/Later",
    "Recurring issues?/Yes/No",
  ],
  [
    "Which professional capabilities do you require?",
    "Functions/Finance/Marketing/Sales/HR/Technology",
    "Seniority/Junior/Experienced/Leadership",
    "Volume/One/Several/Team",
    "Skills gap/Technical/Management/Communication",
    "Duration/Ongoing/Temporary/Seasonal",
  ],
  [
    "What type of professional support would you prefer?",
    "Arrangement/Employee/Freelance/Managed chair",
    "Location/Remote/Hybrid/On-site",
    "Schedule/Full-time/Part-time/Flexible",
    "Backup needed?/Yes/No",
  ],
  [
    "Which systems and processes would you like to improve?",
    "Systems/CRM/ERP/Reporting",
    "SOP coverage/None/Partial/Complete",
    "Automation need/Low/High",
    "Controls/Finance/Quality/Compliance",
    "Review cycle/Weekly/Monthly/Quarterly",
  ],
  [
    "What business growth support do you require?",
    "Support/Research/Marketing/Mentoring",
    "Funding interest/Yes/No",
    "Expansion/Local/International/None",
    "Partnerships/Distribution/Technology/Advisory",
  ],
  [
    "How would you like Swetark to support you?",
    "First step/Assessment/Recruitment/Chair design",
    "Frequency/Once/Monthly/Quarterly",
    "Preferred channel/Email/Phone/Meeting",
    "Planning horizon/Now/Next quarter/Later",
  ],
];
export const departmentFields = "*name:Department|Lead|Description";
export const chairFields =
  "*name:Chair name|*Department|*Model|Description|Responsibilities|Knowledge|Skills|Years|Qualifications|Outputs|Location|Arrangement|Workload:Monthly workload|Peak:Peak workload|Duration|Capacity:Existing capacity|Additional:Additional capacity|Backup:Replacement and backup|Software|Quality|Reporting";
export const chairModels = split(
  "Dedicated|Shared|Fractional|Seasonal|Managed|Virtual",
);
export const memberFields = "*name:Team member|*Email|*Role|*status:Access";
export const memberOptions = {
  Role: ["Team lead", "Team member"],
  status: ["Active", "Suspended"],
};
export const steps = [
  "Profile",
  "Know Your Business",
  "Departments",
  "Chairs",
  "Team",
  "Membership details",
];
export type Registration = {
  step: number;
  profile: Row;
  answers: Row;
  departments: Row[];
  chairs: Row[];
  team: Row[];
  planId: string;
  returnId: string;
};
