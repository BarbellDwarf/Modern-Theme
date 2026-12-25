<?php

use humhub\components\View;
use humhub\helpers\Html;
use humhub\modules\content\widgets\richtext\AbstractRichTextEditor;
use humhub\modules\file\handler\BaseFileHandler;
use humhub\modules\file\widgets\FileHandlerButtonDropdown;
use humhub\modules\file\widgets\FilePreview;
use humhub\modules\file\widgets\UploadButton;
use humhub\modules\mail\models\forms\ReplyForm;
use humhub\modules\mail\models\Message;
use humhub\modules\mail\widgets\ConversationHeader;
use humhub\modules\mail\widgets\ConversationTags;
use humhub\modules\mail\widgets\MailRichtextEditor;
use humhub\modules\mail\widgets\Messages;
use humhub\widgets\bootstrap\Button;
use humhub\widgets\form\ActiveForm;

/* @var $this View */
/* @var $replyForm ReplyForm */
/* @var $messageCount int */
/* @var $message Message|null */
/* @var $fileHandlers BaseFileHandler[] */
?>
<div class="panel panel-default mt2026-mail-shell">
    <?php if ($message === null) : ?>
        <div class="panel-body">
            <?= Yii::t('MailModule.base', 'There are no messages yet.'); ?>
        </div>
    <?php else : ?>
        <div class="panel-heading mt2026-mail-header-shell">
    <div id="mail-conversation-header" class="mt2026-mail-header-row">
            <?= ConversationHeader::widget(['message' => $message]) ?>
                </div>

    <button type="button" class="mt2026-mail-settings-btn" aria-label="<?= Yii::t('ModernTheme.base', 'Message settings') ?>" title="<?= Yii::t('ModernTheme.base', 'Message settings') ?>">
                <i class="fa fa-sliders" aria-hidden="true"></i>
            </button>
        </div>

        <?= ConversationTags::widget(['message' => $message]) ?>

        <div class="panel-body conversation-entry-container">
            <div class="conversation-entry-list">
                <?= Messages::widget(['message' => $message]) ?>
            </div>
        </div>

        <div class="mt2026-mail-composer-dock">
            <div id="mail-create-form-<?= $message->id ?>" class="panel panel-default mail-message-form content_create">
                <div class="panel-body">
                    <?php if ($message->isBlocked()) : ?>
                        <div class="alert alert-danger">
                            <?= Yii::t('MailModule.base', 'You are not allowed to participate in this conversation. You have been blocked by: {userNames}.', [
                                'userNames' => implode(', ', $message->getBlockerNames())
                            ]); ?>
                        </div>
                    <?php else : ?>
                        <?php $form = ActiveForm::begin(['enableClientValidation' => false, 'acknowledge' => true]) ?>
<?= Html::hiddenInput('showDateBadge', '1') ?>

                        <div class="richtext-create-input-group">
                            <?= $form->field($replyForm, 'message')->widget(MailRichtextEditor::class, [
                                'id' => 'reply-' . time(),
                                'layout' => AbstractRichTextEditor::LAYOUT_INLINE,
                            ])->label(false) ?>

                            <div class="richtext-create-buttons">
                                <?php $uploadButton = UploadButton::widget([
                                    'id' => 'mail-create-upload-' . $message->id,
                                    'tooltip' => Yii::t('ContentModule.base', 'Attach Files'),
                                    'options' => ['class' => 'main_mail_upload'],
                                    'progress' => '#mail-create-upload-progress-' . $message->id,
                                    'preview' => '#mail-create-upload-preview-' . $message->id,
                                    'dropZone' => '#mail-create-form-' . $message->id,
                                    'max' => Yii::$app->getModule('content')->maxAttachedFiles,
                                    'cssButtonClass' => 'btn-light btn-sm',
                                ]) ?>
                                <?= FileHandlerButtonDropdown::widget([
                                    'primaryButton' => $uploadButton,
                                    'handlers' => $fileHandlers,
                                    'cssButtonClass' => 'btn-light btn-sm',
                                    'pullRight' => true,
                                ]) ?>
                                <?= Button::accent()
                                    ->cssClass('reply-button')
                                    ->submit()
                                    ->action('reply', $replyForm->getUrl())
                                    ->icon('paper-plane-o')
                                    ->options(['aria-label' => Yii::t('MailModule.base', 'Send'), 'title' => Yii::t('MailModule.base', 'Send')])
                                    ->sm() ?>
                            </div>
                        </div>

                        <div id="mail-create-upload-progress-<?= $message->id ?>" class="mt2026-mail-upload-progress"></div>

                        <?= FilePreview::widget([
                            'id' => 'mail-create-upload-preview-' . $message->id,
                            'options' => ['class' => 'mt2026-mail-upload-preview'],
                            'edit' => true,
                        ]) ?>

                        <?php ActiveForm::end(); ?>
                    <?php endif; ?>
                </div>
            </div>
        </div>
    <?php endif; ?>

    <script <?= Html::nonce() ?>>
        humhub.modules.mail.notification.setMailMessageCount(<?= $messageCount ?>);
    </script>
</div>
