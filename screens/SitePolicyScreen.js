import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const SECTIONS = [
  {
    id: 'purpose',
    title: '1. Purpose & Scope',
    icon: 'information-circle-outline',
    content: `SIT Sandbox is the official online discussion board of the School of Information Technology (SIT), University of Baguio. It is a space for students, faculty, and administrators to exchange ideas, ask questions, share announcements, and foster academic community.

These policies apply to all users of the platform, regardless of role. By registering and using SIT Sandbox you agree to abide by these rules at all times.`,
  },
  {
    id: 'eligibility',
    title: '2. Eligibility & Account Registration',
    icon: 'person-add-outline',
    content: `• Only users with a valid @s.ubaguio.edu (student) or @e.ubaguio.edu (faculty/staff) email address may register.
• Each person may hold only one account. Creating duplicate accounts is grounds for permanent removal.
• You are responsible for all activity that takes place under your account. Keep your credentials confidential.
• Accounts must be email-verified before posting is permitted.`,
  },
  {
    id: 'conduct',
    title: '3. Community Standards & Acceptable Use',
    icon: 'shield-checkmark-outline',
    content: `Users are expected to engage respectfully and constructively at all times. The following are strictly prohibited:

a) Harassment & Bullying — Any post, comment, or reply that personally attacks, intimidates, demeans, or threatens another individual.

b) Hate Speech — Content that promotes discrimination based on race, ethnicity, religion, gender, sexual orientation, disability, or any other protected characteristic.

c) Misinformation — Deliberately spreading false or misleading information, especially on matters that may affect academic or institutional decisions.

d) Spam & Self-Promotion — Repetitive, unsolicited, or off-topic content; posting the same content multiple times; advertising unrelated commercial products.

e) Doxxing & Privacy Violations — Sharing another person's private information (contact details, home address, personal photos, etc.) without their consent.

f) Illegal Content — Content that violates Philippine law, including but not limited to copyright infringement, defamation, and incitement to violence.

g) Impersonation — Pretending to be another person, faculty member, or official representative of the university.`,
  },
  {
    id: 'content',
    title: '4. Content Guidelines',
    icon: 'document-text-outline',
    content: `• Post titles must be clear and accurately reflect the content (max 200 characters).
• Post bodies and comments must be relevant to the academic community (max 2,000 characters for posts; 500 for comments and replies).
• Images, links, and attachments must be appropriate and not lead to malicious or off-topic sites.
• Anonymous posting is available to students to encourage candid feedback. Admins may de-anonymize posts when required for disciplinary review.
• Faculty and Admin posts are visible to all users and are highlighted accordingly.`,
  },
  {
    id: 'voting',
    title: '5. Voting & Engagement',
    icon: 'thumbs-up-outline',
    content: `• Users may upvote or downvote posts (but not their own).
• Vote manipulation — creating fake accounts or colluding to inflate/deflate scores — is prohibited and will result in account suspension or banning.
• Vote counts on your posts are private to protect anonymity; only the net score is displayed publicly.`,
  },
  {
    id: 'moderation',
    title: '6. Moderation & Enforcement',
    icon: 'hammer-outline',
    content: `Administrators actively monitor SIT Sandbox. Depending on the severity of the violation, the following actions may be taken:

• Content Removal — Posts, comments, or replies that violate policy may be hidden or permanently deleted without prior notice.
• Warning — For minor first-time violations, a warning may be issued.
• Suspension — Temporary loss of posting privileges for a defined period. The affected user will be notified in-app and by email.
• Permanent Ban — Repeated or severe violations will result in permanent account deactivation. The affected user will be notified in-app and by email.

All moderation actions are logged and reviewed by senior administrators to ensure fairness and consistency.`,
  },
  {
    id: 'reporting',
    title: '7. Reporting Violations',
    icon: 'flag-outline',
    content: `If you encounter content that appears to violate this policy:

• Tap the flag icon (🚩) on any post, comment, or user to file a report.
• Select the most appropriate reason and provide additional context if possible.
• Reports are reviewed by administrators, typically within 24–48 hours.
• Filing false or malicious reports is itself a policy violation.`,
  },
  {
    id: 'privacy',
    title: '8. Privacy',
    icon: 'lock-closed-outline',
    content: `• Your data (name, email, program) is collected solely for the purpose of operating SIT Sandbox.
• Anonymously posted content does not display your identity to other users; however, your identity is still associated with the content internally for moderation purposes.
• We do not sell or share your personal data with third parties outside the university.
• For full details refer to the University of Baguio Privacy Policy.`,
  },
  {
    id: 'amendments',
    title: '9. Policy Amendments',
    icon: 'refresh-outline',
    content: `This policy may be updated periodically to reflect changes in platform functionality, university regulations, or applicable law. Users will be notified of material changes through in-app announcements. Continued use of SIT Sandbox after a policy update constitutes acceptance of the revised terms.

Last updated: January 2025.`,
  },
  {
    id: 'contact',
    title: '10. Contact & Appeals',
    icon: 'mail-outline',
    content: `If you believe a moderation action taken against your account was in error, you may submit an appeal by emailing the SIT administration at sit@ubaguio.edu with the subject line "SIT Sandbox Appeal".

For general questions about this policy, contact your course facilitator or the SIT Department Secretary.`,
  },
];

const SitePolicyScreen = ({ navigation }) => {
  const [expandedSections, setExpandedSections] = useState({ purpose: true });

  const toggle = (id) => {
    setExpandedSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const all = {};
    SECTIONS.forEach((s) => { all[s.id] = true; });
    setExpandedSections(all);
  };

  const collapseAll = () => setExpandedSections({});

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.logo}>Site Policy</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Hero banner */}
        <View style={styles.heroBanner}>
          <Ionicons name="shield-checkmark" size={36} color="#fff" />
          <Text style={styles.heroTitle}>SIT Sandbox Community Guidelines</Text>
          <Text style={styles.heroSubtitle}>
            Read our policies to understand how to participate responsibly in this community.
          </Text>
        </View>

        {/* Expand / Collapse controls */}
        <View style={styles.controls}>
          <TouchableOpacity onPress={expandAll} style={styles.controlBtn}>
            <Text style={styles.controlBtnText}>Expand All</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={collapseAll} style={styles.controlBtn}>
            <Text style={styles.controlBtnText}>Collapse All</Text>
          </TouchableOpacity>
        </View>

        {/* Policy sections */}
        {SECTIONS.map((section) => (
          <View key={section.id} style={styles.sectionCard}>
            <TouchableOpacity
              style={styles.sectionHeader}
              onPress={() => toggle(section.id)}
              activeOpacity={0.7}
            >
              <View style={styles.sectionHeaderLeft}>
                <Ionicons name={section.icon} size={20} color="#1a73e8" style={styles.sectionIcon} />
                <Text style={styles.sectionTitle}>{section.title}</Text>
              </View>
              <Ionicons
                name={expandedSections[section.id] ? 'chevron-up' : 'chevron-down'}
                size={18}
                color="#666"
              />
            </TouchableOpacity>

            {expandedSections[section.id] && (
              <View style={styles.sectionBody}>
                <Text style={styles.sectionContent}>{section.content}</Text>
              </View>
            )}
          </View>
        ))}

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            By using SIT Sandbox you acknowledge that you have read and agree to these guidelines.
          </Text>
        </View>
        <View style={{ height: 80 }} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#f5f5f5' 
  },
  header: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    paddingTop: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingBottom: 12,
  },
  backButton: { 
    padding: 5 
  },
  backIcon: { 
    fontSize: 24, 
    color: '#333' 
  },
  logo: { 
    fontSize: 20, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  placeholder: { 
    width: 34 
  },
  content: { 
    flex: 1 
  },

  heroBanner: {
    backgroundColor: '#1a73e8',
    padding: 24,
    alignItems: 'center',
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 10,
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: 13,
    color: '#e3f2fd',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },

  controls: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 15,
    paddingVertical: 10,
    gap: 10,
  },
  controlBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#1a73e8',
  },
  controlBtnText: { 
    fontSize: 12, 
    color: '#1a73e8', 
    fontWeight: '600' 
  },

  sectionCard: {
    backgroundColor: '#fff',
    marginHorizontal: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
  },
  sectionHeaderLeft: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    flex: 1, marginRight: 8 
  },
  sectionIcon: { 
    marginRight: 10 
  },
  sectionTitle: { 
    fontSize: 15, 
    fontWeight: 'bold', 
    color: '#000', 
    flex: 1 
  },
  sectionBody: {
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    padding: 15,
  },
  sectionContent: { 
    fontSize: 14, 
    color: '#333', 
    lineHeight: 22 
  },

  footer: {
    margin: 15,
    padding: 15,
    backgroundColor: '#e3f2fd',
    borderWidth: 1,
    borderColor: '#1a73e8',
  },
  footerText: { 
    fontSize: 13, 
    color: '#1a73e8', 
    textAlign: 'center', 
    lineHeight: 18
  },
});

export default SitePolicyScreen;
