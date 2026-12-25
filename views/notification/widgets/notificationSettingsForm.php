<?php

/* @var $model \humhub\modules\notification\models\forms\NotificationSettings */
/* @var $form \humhub\widgets\form\ActiveForm */
/* @var $showSpaces bool */
/* @var $defaultSpaces \humhub\modules\space\models\Space[] */

use humhub\helpers\Html;

?>
<br/>

<?php if ($showSpaces): ?>
    <?= humhub\modules\space\widgets\SpacePickerField::widget([
        'form' => $form,
        'model' => $model,
        'attribute' => 'spaceGuids',
        'defaultResults' => $defaultSpaces,
        'maxSelection' => 10,
    ]) ?>
<?php endif; ?>

<div class="grid-view table-responsive permission-grid-editor mt2026-notification-settings-grid" style="padding-top:0px;">
    <table class="table table-middle table-hover">
        <thead>
        <tr>
            <th scope="col"><?= Yii::t('NotificationModule.base', 'Type') ?></th>
            <?php foreach ($model->targets() as $target): ?>
                <th scope="col" class="text-center" style="white-space: nowrap">
                    <?= Html::encode($target->getTitle()) ?>
                </th>
            <?php endforeach; ?>
        </tr>
        </thead>
        <tbody>
        <?php foreach ($model->categories() as $category): ?>
            <tr>
                <td class="notification-type">
                    <strong><?= Html::encode($category->getTitle()) ?></strong><br/>
                    <?= Html::encode($category->getDescription()) ?>
                </td>

                <?php foreach ($model->targets() as $target): ?>
                    <?php
                    $disabled = !$target->isEditable($model->user) || $category->isFixedSetting($target);
                    $targetTitle = $target->getTitle();
                    $settingLabel = $category->getTitle() . ' ' . $targetTitle;
                    ?>
                    <td class="text-center mt2026-notification-target" data-label="<?= Html::encode($targetTitle) ?>">
                        <label class="mt2026-table-checkbox mt2026-notification-toggle">
                            <span class="mt2026-notification-toggle-label" aria-hidden="true"><?= Html::encode($targetTitle) ?></span>
                            <?= Html::checkbox(
                                $model->getSettingFormname($category, $target),
                                $target->isCategoryEnabled($category, $model->user),
                                [
                                    'style' => 'margin:0px;',
                                    'disabled' => $disabled,
                                    'aria-label' => $settingLabel,
                                ]
                            ) ?>
                        </label>
                    </td>
                <?php endforeach; ?>
            </tr>
        <?php endforeach; ?>
        </tbody>
    </table>
</div>
