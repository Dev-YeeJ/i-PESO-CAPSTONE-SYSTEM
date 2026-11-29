// Display names for employer requirement document types.
const LABELS = {
  mayors_permit: "Mayor's Permit",
  bir_certificate: 'BIR Certificate of Registration (Form 2303)',
  philJobnet_proof: 'PhilJobNet Registration Proof',
  dti_certificate: 'DTI Certificate of Registration',
  sec_certificate: 'SEC Certificate of Registration',
  prpa_license: 'DOLE PRPA License',
  dme_poea_license: 'DMW / POEA License',
  affidavit_of_undertaking: 'Affidavit of Undertaking',
  no_pending_case_certificate: 'Certificate of No Pending Case (DOLE)',
}

export const documentLabel = (type) => LABELS[type] || type
