<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/**
 * A single in-app notification stored in the notifications table.
 * The type matches the notification types used by the mobile app
 * (post_comment, new_report, admin_post_deleted, ...).
 */
class ActivityNotification extends Notification
{
    public function __construct(
        public string $kind,
        public string $message,
        public ?string $url = null,
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'kind' => $this->kind,
            'message' => $this->message,
            'url' => $this->url,
        ];
    }
}
