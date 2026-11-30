<x-layout title="Community guidelines">
    @php
        $sections = [
            'Purpose & Scope' => [
                'SIT Sandbox is the official online discussion board of the School of Information Technology (SIT), University of Baguio. It is a space for students, faculty, and administrators to exchange ideas, ask questions, share announcements, and foster academic community.',
                'These policies apply to all users of the platform, regardless of role. By registering and using SIT Sandbox you agree to abide by these rules at all times.',
            ],
            'Eligibility & Account Registration' => [
                'Only users with a valid @s.ubaguio.edu (student) or @e.ubaguio.edu (faculty/staff) email address may register.',
                'Each person may hold only one account. Creating duplicate accounts is grounds for permanent removal.',
                'You are responsible for all activity that takes place under your account. Keep your credentials confidential.',
                'Accounts must be email-verified before posting is permitted.',
            ],
            'Community Standards & Acceptable Use' => [
                'Users are expected to engage respectfully and constructively at all times. The following are strictly prohibited:',
                'Harassment & Bullying — Any post or comment that personally attacks, intimidates, demeans, or threatens another individual.',
                'Hate Speech — Content that promotes discrimination based on race, ethnicity, religion, gender, sexual orientation, disability, or any other protected characteristic.',
                'Misinformation — Deliberately spreading false or misleading information, especially on matters that may affect academic or institutional decisions.',
                'Spam & Self-Promotion — Repetitive, unsolicited, or off-topic content; posting the same content multiple times; advertising unrelated commercial products.',
                'Doxxing & Privacy Violations — Sharing another person\'s private information without their consent.',
                'Illegal Content — Content that violates Philippine law, including but not limited to copyright infringement, defamation, and incitement to violence.',
                'Impersonation — Pretending to be another person, faculty member, or official representative of the university.',
            ],
            'Content Guidelines' => [
                'Post titles must be clear and accurately reflect the content (max 200 characters).',
                'Posts and comments must be relevant to the academic community (max 2,000 characters for posts; 500 for comments).',
                'Anonymous posting is available to students to encourage candid feedback. Admins may see the author of an anonymous post when required for disciplinary review.',
                'Student posts are reviewed by an admin before they appear on the board. Faculty and admin posts are published immediately.',
            ],
            'Voting & Engagement' => [
                'Users may upvote or downvote posts, but not their own.',
                'Vote manipulation — creating fake accounts or colluding to inflate or deflate scores — is prohibited and will result in account suspension or banning.',
                'Only the net score of a post is displayed publicly.',
            ],
            'Moderation & Enforcement' => [
                'Content Removal — Posts or comments that violate policy may be removed without prior notice.',
                'Suspension — Temporary loss of access for a defined period. The affected user is notified in-app.',
                'Permanent Ban — Repeated or severe violations result in permanent account deactivation.',
                'All moderation actions are logged and reviewed to ensure fairness and consistency.',
            ],
            'Reporting Violations' => [
                'Use “Report this post” on any post to file a report.',
                'Select the most appropriate reason and provide additional context if possible.',
                'Reports are reviewed by administrators, typically within 24–48 hours.',
                'Filing false or malicious reports is itself a policy violation.',
            ],
            'Privacy' => [
                'Your data (name, email, program) is collected solely for the purpose of operating SIT Sandbox.',
                'Anonymously posted content does not display your identity to other users; however, your identity is still associated with the content internally for moderation purposes.',
                'We do not sell or share your personal data with third parties outside the university.',
            ],
            'Contact & Appeals' => [
                'If you believe a moderation action taken against your account was in error, you may submit an appeal by emailing the SIT administration at sit@ubaguio.edu with the subject line “SIT Sandbox Appeal”.',
                'For general questions about this policy, contact your course facilitator or the SIT Department Secretary.',
            ],
        ];
    @endphp

    <div class="mx-auto max-w-3xl">
        <h1 class="mb-1 text-3xl font-bold tracking-tight">Community guidelines</h1>
        <p class="mb-6 text-sm text-slate-600">The rules every member of SIT Sandbox agrees to follow.</p>

        <div class="space-y-3">
            @foreach ($sections as $heading => $paragraphs)
                <details class="card p-0" @if ($loop->first) open @endif>
                    <summary class="cursor-pointer px-5 py-4 font-bold">{{ $loop->iteration }}. {{ $heading }}</summary>
                    <ul class="space-y-2 px-5 pb-5 text-sm leading-relaxed text-slate-700">
                        @foreach ($paragraphs as $paragraph)
                            <li>{{ $paragraph }}</li>
                        @endforeach
                    </ul>
                </details>
            @endforeach
        </div>
    </div>
</x-layout>
