<?php

use humhub\modules\mail\models\forms\InboxFilterForm;
use humhub\modules\mail\permissions\StartConversation;
use humhub\modules\mail\widgets\ConversationInbox;
use humhub\modules\mail\widgets\InboxFilter;
use humhub\modules\mail\widgets\NewMessageButton;
use humhub\modules\ui\icon\widgets\Icon;

$canStartConversation = Yii::$app->user->can(StartConversation::class);
$filterModel = new InboxFilterForm();
?>
<div id="mail-conversation-overview" class="panel panel-default mail-inbox-messages mt2026-mail-sidebar">
    <div class="panel-heading mt2026-mail-sidebar-head">
        <div class="mt2026-mail-sidebar-top">
            <a class="mt2026-mail-sidebar-title" href="#" data-action-click="mail.inbox.toggleInbox">
                <span class="d-sm-none"><?= Icon::get('bars') ?></span>
                <span><?= Yii::t('MailModule.base', 'Conversations') ?></span>
            </a>
            <?php if ($canStartConversation): ?>
                <?= NewMessageButton::widget([
                    'icon' => 'plus',
                    'label' => Yii::t('MailModule.base', 'New message'),
                    'id' => 'mail-conversation-create-button',
                    'cssClass' => 'mt2026-mail-new-btn',
                ]) ?>
            <?php endif; ?>
        </div>
        <div class="inbox-wrapper mt2026-mail-filter-wrapper">
            <?= InboxFilter::widget(['model' => $filterModel]) ?>
        </div>
    </div>
    <div class="inbox-wrapper mt2026-mail-inbox-wrapper">
        <?= ConversationInbox::widget(['filter' => $filterModel]) ?>
    </div>
</div>
