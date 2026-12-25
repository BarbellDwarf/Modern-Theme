<?php

/**
 * Shows a  preview of given $userMessage (UserMessage).
 *
 * This can be the notification list or the message navigation
 */

use humhub\modules\mail\models\Message;
use humhub\modules\user\models\User;
use humhub\modules\user\widgets\Image;
use yii\helpers\Html;

/* @var $message Message */
/* @var $messageTitle string */
/* @var $messageText string */
/* @var $messageTime string */
/* @var $lastParticipant User */
/* @var $isPinned bool */
/* @var $options array */

$timestamp = $message->updated_at ?? $message->created_at;
$messageDate = new DateTime($timestamp, new DateTimeZone(Yii::$app->timeZone));
$messageIso = $messageDate->format('c');
$messageLabel = $messageDate->format('M j, Y');
$messageTitleLabel = $messageDate->format('M j, Y, g:i A T');
?>
<?= Html::beginTag('a', $options) ?>
    <div class="mail-link">
        <div class="d-flex">
            <div class="flex-shrink-0 me-2">
                <?= $lastParticipant ? Image::widget([
                    'user' => $lastParticipant,
                    'width' => '32',
                    'link' => false,
                    'htmlOptions' => $lastParticipant->isBlockedForUser() ? ['class' => 'conversation-blocked-recipient'] : [],
                ]) : '' ?>
            </div>
            <div class="text-break flex-grow-1">
                <h4 class="mt-0">
                    <?= Html::encode($messageTitle) . ' ' . $message->getPinIcon(isPinned: $isPinned) ?>
                    <time datetime="<?= Html::encode($messageIso) ?>" title="<?= Html::encode($messageTitleLabel) ?>" aria-label="<?= Html::encode($messageTitleLabel) ?>"><?= Html::encode($messageLabel) ?></time>
                </h4>
                <span class="new-message-badge"></span>
                <?php if ($message->title): ?>
                    <h5>
                        <?= Html::encode($message->title) ?>
                    </h5>
                <?php endif; ?>
                <div class="mail-last-entry">
                    <?= $messageText ?>
                </div>
            </div>
        </div>
    </div>
<?= Html::endTag('a') ?>
