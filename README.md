# 🧬 Decentralized Clinical Trial Data Sharing Platform

Welcome to a revolutionary platform that accelerates drug development by enabling secure, decentralized sharing of clinical trial data on the Stacks blockchain! This Web3 project addresses real-world challenges in the pharmaceutical industry, such as data silos, privacy concerns, slow collaboration between researchers, and delays in bringing life-saving drugs to market. By leveraging blockchain's immutability and transparency, it fosters trustless data exchange while incentivizing participation through token rewards.

## ✨ Features

🔒 Secure data hashing and encryption for privacy-preserving sharing  
📊 Immutable records of clinical trial datasets with timestamps  
🤝 Consent-based access controls for patients and researchers  
💰 Token incentives for data contributors and validators  
🔍 Verifiable data integrity checks to prevent tampering  
🚀 Streamlined collaboration tools for faster trial analysis and drug discovery  
📈 Governance mechanisms for platform evolution  
✅ Compliance-friendly design with auditable trails  

## 🛠 How It Works

This platform is built using Clarity smart contracts on the Stacks blockchain, ensuring Bitcoin-level security. It involves 8 core smart contracts to handle various aspects of data management, security, and incentives:

1. **UserRegistry.clar**: Registers users (patients, researchers, pharma companies) with roles and verifies identities via decentralized identifiers (DIDs).  
2. **TrialManager.clar**: Allows creation and management of clinical trials, including metadata storage like trial phases, protocols, and participant criteria.  
3. **DataSubmission.clar**: Handles uploading hashed clinical data (e.g., anonymized patient records) with timestamps for immutability.  
4. **ConsentManager.clar**: Manages patient consents using granular permissions, allowing revocation or time-bound access.  
5. **AccessControl.clar**: Enforces role-based access lists (RBAC) to control who can view or query shared data.  
6. **IntegrityVerifier.clar**: Provides functions to verify data hashes and ensure no alterations have occurred post-submission.  
7. **RewardToken.clar**: Implements an ERC-20-like token (e.g., DCT-Token) for rewarding data sharers and validators based on contributions.  
8. **GovernanceDAO.clar**: Enables token holders to vote on platform upgrades, such as new features or reward adjustments.  

**For Patients/Participants**  
- Register via UserRegistry and provide consent through ConsentManager.  
- Submit anonymized data hashes using DataSubmission—earn rewards automatically via RewardToken for valuable contributions.  
- Revoke access anytime to maintain control over your data privacy.  

**For Researchers/Pharma Companies**  
- Create trials in TrialManager and request data access via AccessControl, respecting consents.  
- Use IntegrityVerifier to confirm data authenticity before analysis.  
- Query shared datasets securely, accelerating insights and reducing redundant trials.  
- Participate in governance votes to shape the platform's future.  

**For Validators/Community**  
- Stake tokens in GovernanceDAO to validate data submissions and earn rewards.  
- Use IntegrityVerifier to challenge suspicious data, maintaining platform trust.  
