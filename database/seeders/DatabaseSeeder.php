<?php

namespace Database\Seeders;

use App\Models\AdminAction;
use App\Models\Comment;
use App\Models\Post;
use App\Models\Program;
use App\Models\Report;
use App\Models\User;
use App\Notifications\ActivityNotification;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        // ---- Programs (lookup table) -----------------------------------
        $programs = collect([
            ['code' => 'BSIT', 'name' => 'Bachelor of Science in Information Technology'],
            ['code' => 'BSCS', 'name' => 'Bachelor of Science in Computer Science'],
            ['code' => 'BSCoE', 'name' => 'Bachelor of Science in Computer Engineering'],
            ['code' => 'ACT-SDE', 'name' => 'Associate in Computer Technology – Software Development'],
            ['code' => 'ACT-SM', 'name' => 'Associate in Computer Technology – Service Management'],
        ])->map(fn (array $p) => Program::create($p));

        $randomProgram = fn () => ['program_id' => $programs->random()->id];

        // ---- Demo accounts (password for all: Password1!) --------------
        $admin = User::factory()->admin()->create([
            'first_name' => 'Sandbox',
            'last_name' => 'Admin',
            'email' => 'admin@e.ubaguio.edu',
            'program_id' => $programs->firstWhere('code', 'BSIT')->id,
        ]);

        $educator = User::factory()->educator()->create([
            'first_name' => 'Maria',
            'last_name' => 'Santos',
            'email' => 'educator@e.ubaguio.edu',
            'program_id' => $programs->firstWhere('code', 'BSCS')->id,
        ]);

        $student = User::factory()->create([
            'first_name' => 'Juan',
            'last_name' => 'Dela Cruz',
            'email' => 'student@s.ubaguio.edu',
            'program_id' => $programs->firstWhere('code', 'BSIT')->id,
        ]);

        User::factory()->educator()->count(2)->state($randomProgram)->create();
        $students = User::factory()->count(10)->state($randomProgram)->create()->push($student);

        // One suspended account, to show the moderation features.
        $suspended = $students->first();
        $suspended->forceFill([
            'status' => 'suspended',
            'suspended_until' => now()->addDays(3),
            'status_reason' => 'Repeated off-topic posts.',
        ])->save();
        AdminAction::record($admin, 'user_suspend', "{$suspended->full_name} ({$suspended->email}) was suspended for 3 days.");

        $users = User::where('status', 'verified')->get();
        $faculty = $users->where('role', '!=', User::ROLE_STUDENT);
        $activeStudents = $users->where('role', User::ROLE_STUDENT);

        // ---- Posts with tags -------------------------------------------
        // [title, content, tags, author: student|faculty, pinned]
        $topics = [
            ['When will the enrollment schedule for 2nd semester be posted?', 'Does anyone know when the enrollment schedule will be released? Last semester it came out late and many of us missed our preferred sections.', ['Enrollment'], 'student', false],
            ['Wi-Fi in the S building keeps disconnecting', 'The connection in the 4th floor labs drops every few minutes, which makes it hard to finish lab activities. Is IT services aware of this?', ['Facilities', 'Wi-Fi'], 'student', false],
            ['Study group for Data Structures midterms', 'Looking for classmates who want to review trees and graphs together this weekend at the library.', ['Exam', 'Study group', 'BSCS'], 'student', false],
            ['Reminder: Capstone proposal defense schedule', 'Capstone groups, please check the department board for your defense slots and submit your revised manuscripts on time.', ['Capstone', 'Announcement'], 'faculty', true],
            ['Suggestion: extend library hours during finals week', 'It would help a lot if the library stayed open until 9 PM during finals week since many of us commute and study on campus.', ['Facilities', 'Exam'], 'student', false],
            ['Lost USB drive in Room S-405', 'I left a black 32GB USB drive in S-405 after our WEBSYS class. It has my project files. Please message me if you found it.', ['Lost and found'], 'student', false],
            ['Tips for passing the networking certification exam?', 'For those who already took the exam, what resources did you use? Any practice tests you can recommend?', ['Exam', 'Networking'], 'student', false],
            ['Department seminar on cybersecurity careers', 'There will be a seminar on cybersecurity careers next Friday at the auditorium. Attendance counts toward your seminar requirement.', ['Seminar', 'Announcement'], 'faculty', true],
            ['Laravel or Django for our final project?', 'Our group is torn between Laravel and Django. Which one would you recommend for a first full-stack project?', ['WEBSYS', 'Projects'], 'student', false],
            ['Canteen prices went up again', 'Has anyone else noticed the price increase at the canteen? Some meals went up by almost 20 pesos.', ['Campus life'], 'student', false],
            ['Request for more power outlets in the study area', 'The study area near the elevator only has two working outlets. Can more be installed?', ['Facilities'], 'student', false],
            ['Intramurals e-sports team tryouts', 'Tryouts for the SIT e-sports team are open. Sign up at the student council office before the end of the month.', ['Campus life', 'Sports'], 'faculty', false],
            ['Where can we borrow Arduino kits?', 'For our embedded systems project, we need a few Arduino kits. Does the department lend them out?', ['BSCoE', 'Projects'], 'student', false],
            ['Thank you to the lab assistants!', 'Shoutout to the lab assistants who helped us fix our machines before the practical exam. You saved our grades.', ['Campus life'], 'student', false],
            ['Feedback on the new grading portal', 'The new portal looks nice, but it is slow to load on mobile data. Is anyone else having this problem?', ['Feedback'], 'student', false],
            ['Buy cheap game credits here!!!', 'Message me for discounted game credits, limited stocks only. Not related to school but you will like it.', ['Spam'], 'student', false],
        ];

        $posts = collect($topics)->map(function (array $topic, int $i) use ($faculty, $activeStudents) {
            [$title, $content, $tags, $authorType, $pinned] = $topic;
            $author = $authorType === 'faculty' ? $faculty->random() : $activeStudents->random();
            $createdAt = now()->subHours(($i + 1) * 7);

            $post = Post::factory()->create([
                'user_id' => $author->id,
                'title' => $title,
                'content' => $content,
                'is_anonymous' => $authorType === 'student' && $i % 4 === 1,
                'is_pinned' => $pinned,
                // A few student posts are still waiting for approval.
                'approval_status' => $authorType === 'student' && $i % 5 === 4 ? 'pending' : 'approved',
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ]);

            // Pivot data on post_tag: who added the tag and when.
            $post->syncTags($tags, $author);
            $post->tags()->newPivotQuery()->update(['created_at' => $createdAt, 'updated_at' => $createdAt]);

            return $post;
        });

        // ---- Comments and votes on approved posts ------------------------
        $posts->where('approval_status', 'approved')->each(function (Post $post) use ($users) {
            $others = $users->where('id', '!=', $post->user_id);

            foreach ($others->random(rand(1, 4)) as $commenter) {
                $at = $post->created_at->copy()->addMinutes(rand(5, 300));
                Comment::factory()->create([
                    'post_id' => $post->id,
                    'user_id' => $commenter->id,
                    'created_at' => $at,
                    'updated_at' => $at,
                ]);
            }

            // Pivot data on votes: each voter gets an upvote or downvote (mostly upvotes).
            $votes = $others->random(rand(2, 8))->mapWithKeys(fn (User $voter) => [
                $voter->id => ['type' => rand(1, 4) === 1 ? 'downvote' : 'upvote'],
            ]);
            $post->voters()->attach($votes->all());
        });

        // ---- Reports -----------------------------------------------------
        $spam = $posts->firstWhere('title', 'Buy cheap game credits here!!!');
        $framework = $posts->firstWhere('title', 'Laravel or Django for our final project?');

        foreach ($users->where('id', '!=', $spam->user_id)->random(3) as $reporter) {
            $report = new Report(['reason' => 'Spam or off-topic', 'details' => 'Selling things unrelated to school.']);
            $report->post()->associate($spam);
            $report->reporter()->associate($reporter);
            $report->save();
        }

        $dismissed = new Report(['reason' => 'Spam or off-topic', 'details' => 'Not really an SIT concern.']);
        $dismissed->post()->associate($framework);
        $dismissed->reporter()->associate($users->where('id', '!=', $framework->user_id)->random());
        $dismissed->forceFill(['status' => 'dismissed', 'handled_by' => $admin->id, 'handled_at' => now()->subHour()])->save();
        AdminAction::record($admin, 'report_dismissed', "Dismissed report #{$dismissed->id} on post #{$framework->id}.");

        // Older reports an admin already reviewed and dismissed, spread over other posts.
        $reviewed = [
            ['Misinformation or false content', 'The deadline in this post looks wrong.'],
            ['Inappropriate or offensive content', 'Tone felt rude to me.'],
            ['Harassment or bullying', 'Seems aimed at a classmate.'],
            ['Other', 'Duplicate of an older question.'],
            ['Spam or off-topic', 'Not related to SIT.'],
            ['Privacy violation / doxxing', 'Mentions a section schedule.'],
        ];
        $otherPosts = $posts->where('approval_status', 'approved')
            ->reject(fn (Post $post) => in_array($post->id, [$spam->id, $framework->id], true))
            ->values();

        foreach ($reviewed as $i => [$reason, $details]) {
            $post = $otherPosts[$i % $otherPosts->count()];
            $report = new Report(['reason' => $reason, 'details' => $details]);
            $report->post()->associate($post);
            $report->reporter()->associate($users->where('id', '!=', $post->user_id)->random());
            $report->forceFill(['status' => 'dismissed', 'handled_by' => $admin->id, 'handled_at' => now()->subDays($i + 1)])->save();
        }

        // ---- Notifications for the demo accounts ------------------------
        $admin->notify(new ActivityNotification('new_report', "New report on “{$spam->title}”: Spam or off-topic.", route('admin.reports.index')));
        $student->notify(new ActivityNotification('new_announcement', "New announcement from {$educator->full_name}: “Reminder: Capstone proposal defense schedule”", route('posts.show', $posts[3])));
        $educator->notify(new ActivityNotification('post_comment', "{$student->full_name} commented on your post.", route('posts.index')));
    }
}
