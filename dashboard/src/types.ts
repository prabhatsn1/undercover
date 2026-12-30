export interface QueueClaim {
  claim_id: string;
  summary: string;
  claim_type: string;
  amount_claimed: number;
  customer_name: string;
  status: string;
  decision: Decision | null;
}

export interface Decision {
  outcome: "approve" | "decline" | "refer";
  payout: number;
  explanation: string;
  policy_section: string;
}

export interface ClaimDetail {
  claim: {
    claim_id: string;
    summary: string;
    story: string;
    incident_date: string;
    incident_location: string;
    amount_claimed: number;
    documents: { name: string; content: string }[];
  };
  policy: { plan: string; add_ons: string[]; trip: { destination: string } };
  customer: {
    name: string;
    previous_claims: { filed_on: string; summary: string; outcome: string }[];
  };
  plan: { name: string; deductible: number };
  status: string;
  decision: Decision | null;
  payment: number;
  signed_off: boolean;
  activity: string[];
}
