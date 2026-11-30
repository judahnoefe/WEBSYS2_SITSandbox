# Test log — SIT Sandbox

Every case below is checked by an automated feature test in `tests/Feature/`.
Run them all with:

```bash
php artisan test
```

Last run: **44 tests, 214 assertions, all passing.**

## Required cases (lab manual, Section I)

| # | Test | Expected result | Pass / Fail | Automated test |
|---|------|-----------------|-------------|----------------|
| 1 | Guest opens the list and a detail page | Pages show, with no edit or delete controls | Pass | `PostTest::test_guest_sees_board_and_post_without_edit_controls` |
| 2 | Guest opens the create form by typing its URL | Redirected to the login page | Pass | `PostTest::test_guest_is_redirected_from_create_form` |
| 3 | Register a new account | Account created, logged in, name shown in the navigation | Pass | `AuthTest::test_register_creates_student_logs_in_and_sends_verification` |
| 4 | Log in with a wrong password | Error message shown, email kept in the field | Pass | `AuthTest::test_wrong_password_shows_error_and_keeps_email` |
| 5 | Owner edits their own record | Saves and shows the success message | Pass | `PostTest::test_owner_can_edit_and_other_user_gets_403` |
| 6 | User opens another user's edit URL | 403 Forbidden | Pass | `PostTest::test_owner_can_edit_and_other_user_gets_403` |
| 7 | Non-admin opens an admin-only page | 403 Forbidden | Pass | `ModerationTest::test_non_admin_gets_403_on_every_admin_page` |
| 8 | Admin edits any record | Allowed | Pass | `PostTest::test_admin_can_edit_any_post_including_anonymous_student_post` |
| 9 | Attach, change and remove a pivot link with its extra data | Each change appears on the page and in the database | Pass | `PostTest::test_vote_attach_change_and_toggle_off`, `PostTest::test_tags_are_synced_with_pivot_data` |
| 10 | Open the has-many-through page | Shows the records reached through the middle table | Pass | `PostTest::test_program_page_lists_posts_through_users` |
| 11 | Submit a form with invalid data | Errors shown, old input kept, nothing saved | Pass | `PostTest::test_invalid_post_shows_errors_keeps_input_and_saves_nothing` |
| 12 | Open a list page with query logging on | Same number of queries for 10 or 100 rows | Pass | `PostTest::test_list_pages_run_the_same_number_of_queries_for_more_rows` |
| 13 | Delete a parent record that has children | Follows the delete behavior you chose | Pass | `ModerationTest::test_admin_manages_programs_with_unique_codes` (restrictOnDelete blocks deleting a program with members), `PostTest::test_delete_is_soft` |

## Additional cases for this project

| # | Test | Expected result | Pass / Fail | Automated test |
|---|------|-----------------|-------------|----------------|
| 14 | Register with a non-university email, a weak password, or a forged `role` field | Email and password rejected; `role` ignored (stays Student) | Pass | `AuthTest::test_register_rejects_non_university_email_weak_password_and_role_field` |
| 15 | Register with an `@e.ubaguio.edu` email | Account gets the Educator role | Pass | `AuthTest::test_educator_domain_gets_educator_role` |
| 16 | Fail to log in five times | Sixth attempt is blocked even with the right password | Pass | `AuthTest::test_login_is_rate_limited_after_five_failures` |
| 17 | Log in, then log out | Session regenerated on login, invalidated on logout | Pass | `AuthTest::test_login_regenerates_session_and_logout_invalidates_it` |
| 18 | Banned user logs in; user banned while logged in | Login refused; active session signed out on next request | Pass | `AuthTest::test_banned_user_cannot_log_in`, `AuthTest::test_user_banned_mid_session_is_signed_out` |
| 19 | Suspended user logs in after the suspension ends | Suspension lifted automatically, login allowed | Pass | `AuthTest::test_expired_suspension_is_lifted_on_login` |
| 20 | Unverified user tries to post, then verifies by link | Redirected to verification page; can post after verifying | Pass | `AuthTest::test_unverified_user_cannot_post_until_verified` |
| 21 | Forgot password → email link → new password | Password changed, can log in with it | Pass | `AuthTest::test_password_can_be_reset_by_email_link` |
| 22 | Student posts; educator posts with a forged `user_id` | Student post is pending; educator post approved and owned by the educator | Pass | `PostTest::test_student_post_is_pending_and_educator_post_is_approved` |
| 23 | Another user opens a pending post | 404; the author can still see it | Pass | `PostTest::test_pending_post_is_hidden_from_others` |
| 24 | Educator posts anonymously; student pins a post | Both rejected with a validation error | Pass | `PostTest::test_only_students_can_post_anonymously_and_only_faculty_can_pin` |
| 25 | View an anonymous post as a guest and as an admin | Guest sees “Anonymous” and it is not on the author's public profile; admin sees the real author | Pass | `PostTest::test_anonymous_post_hides_author_except_for_admin` |
| 26 | Vote on your own post | 403 Forbidden | Pass | `PostTest::test_cannot_vote_on_own_post` |
| 27 | Educator pins an announcement | Shown above newer posts; every other user gets a notification | Pass | `PostTest::test_pinned_announcement_goes_to_top_and_notifies_everyone` |
| 28 | Sort the board by “Top voted” | Highest net score first | Pass | `PostTest::test_top_sort_orders_by_net_votes` |
| 29 | Comment, edit the comment, and try as another user | Author notified; only the commenter can edit; others get 403 | Pass | `PostTest::test_comment_create_edit_and_delete_permissions` |
| 30 | Report the same post twice; report your own post | Second report rejected; own post 403 | Pass | `ModerationTest::test_report_once_then_admin_removes_post_and_reporters_are_notified`, `ModerationTest::test_cannot_report_own_post_and_other_needs_details` |
| 31 | Admin removes a reported post | Post soft-deleted, all its reports resolved, reporters and author notified | Pass | `ModerationTest::test_report_once_then_admin_removes_post_and_reporters_are_notified` |
| 32 | Admin dismisses a report | Report dismissed, post stays, reporter notified | Pass | `ModerationTest::test_admin_dismisses_report` |
| 33 | Admin approves a pending post | Post approved, author notified, action logged | Pass | `ModerationTest::test_admin_approves_post_and_author_is_notified` |
| 34 | Admin suspends, bans and reinstates a user | Status changes each time; invalid lengths and admin targets refused | Pass | `ModerationTest::test_admin_suspends_bans_and_reinstates_users` |
| 35 | Edit profile keeping your email; use someone else's | Own email accepted (`unique()->ignore()`); taken email rejected | Pass | `ProfileTest::test_profile_update_with_unique_ignore_on_email` |
| 36 | Change your email | Must verify the new address again | Pass | `ProfileTest::test_changing_email_requires_verification_again` |
| 37 | Open a notification; mark all read; open someone else's | Redirects to the related page and marks read; others' return 404 | Pass | `ProfileTest::test_notifications_can_be_opened_and_marked_read` |
| 38 | Admin renames and deletes a tag | Slug updated; links removed from every post | Pass | `ModerationTest::test_admin_renames_and_deletes_tags` |
