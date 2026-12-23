<?php

use humhub\components\View;
use humhub\helpers\Html;
use humhub\modules\content\widgets\richtext\RichText;
use humhub\modules\file\widgets\ShowFiles;
use humhub\modules\mail\models\MessageEntry;
use humhub\modules\mail\widgets\ConversationEntryMenu;
use humhub\modules\user\widgets\Image;

/* @var $this View */
/* @var $entry MessageEntry */
/* @var $options array */
/* @var $contentClass string */
/* @var $showUser bool */
/* @var $userColor string */
/* @var $showDateBadge bool */
/* @var $isOwnMessage bool */

$entryDate = new DateTime($entry->created_at, new DateTimeZone(Yii::$app->timeZone));
$entryIso = $entryDate->format('c');
$entryTitle = $entryDate->format('M j, Y, g:i A T');
$entryTime = $entryDate->format('g:i A T');

$badgeText = null;
if ($showDateBadge) {
    $today = new DateTime('today', new DateTimeZone(Yii::$app->timeZone));
    $yesterday = (clone $today)->modify('-1 day');
    if ($entryDate->format('Y-m-d') === $today->format('Y-m-d')) {
        $badgeText = Yii::t('MailModule.base', 'Today');
    } elseif ($entryDate->format('Y-m-d') === $yesterday->format('Y-m-d')) {
        $badgeText = Yii::t('MailModule.base', 'Yesterday');
    } else {
        $badgeText = $entryDate->format('M j, Y');
    }
}
?>
<?php if ($badgeText !== null) : ?>
    <div class="conversation-entry-badge conversation-date-badge"><span><time datetime="<?= Html::encode($entryIso) ?>" title="<?= Html::encode($entryTitle) ?>" aria-label="<?= Html::encode($entryTitle) ?>"><?= Html::encode($badgeText) ?></time></span></div>
<?php endif; ?>

<?= Html::beginTag('div', $options) ?>

<div class="d-flex pe-2 gap-2<?= $isOwnMessage ? ' justify-content-end' : '' ?>">

    <?= ConversationEntryMenu::widget(['entry' => $entry]) ?>

    <?php if ($showUser) : ?>
        <span class="author-image float-start">
            <?= Image::widget([
                'user' => $entry->user,
                'width' => 30,
            ]) ?>
        </span>
    <?php endif; ?>

    <div class="<?= $contentClass ?>">
        <div class="markdown-render">
            <?php if ($showUser) : ?>
                <div class="author-label"
                     style="color:<?= $userColor ?>"><?= Html::encode($entry->user->displayName) ?></div>
            <?php endif; ?>
            <?= RichText::output($entry->content) ?>
            <?= ShowFiles::widget(['object' => $entry]) ?>
        </div>
        <div class="conversation-entry-time">
            <?php if ($entry->created_at != $entry->updated_at): ?>
                <span><?= Yii::t('MailModule.base', 'edited') . ' - ' ?></span>
            <?php endif; ?>
            <time datetime="<?= Html::encode($entryIso) ?>" title="<?= Html::encode($entryTitle) ?>" aria-label="<?= Html::encode($entryTitle) ?>"><?= Html::encode($entryTime) ?></time>
        </div>
    </div>
</div>

<?= Html::endTag('div') ?>
