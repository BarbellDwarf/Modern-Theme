<?php

use humhub\helpers\Html;
use humhub\modules\admin\grid\UserActionColumn;
use humhub\modules\admin\models\UserSearch;
use humhub\modules\admin\widgets\ExportButton;
use humhub\modules\user\grid\DisplayNameColumn;
use humhub\modules\user\grid\ImageColumn;
use humhub\widgets\bootstrap\Button;
use humhub\widgets\form\ActiveForm;
use humhub\widgets\GridView;
use yii\data\ActiveDataProvider;
use yii\helpers\Url;

/**
 * @var $searchModel UserSearch
 * @var $dataProvider ActiveDataProvider
 * @var $showPendingRegistrations bool
 */
?>

<div class="panel-body">

    <div class="float-end">
        <?= Button::success(Yii::t('AdminModule.user', 'Add new user'))->icon('user-plus')->sm()->link(['/admin/user/add']) ?>
        <?= ExportButton::widget(['filter' => 'UserSearch']) ?>
    </div>

    <h4><?= Yii::t('AdminModule.user', 'Overview'); ?></h4>
    <div class="text-body-secondary">
        <?= Yii::t('AdminModule.user', 'This overview contains a list of each registered user with actions to view, edit and delete users.'); ?>
    </div>

    <br/>

    <?php $form = ActiveForm::begin(['method' => 'get', 'action' => Url::to(['/admin/user/list'])]); ?>
    <div class="container gx-0 overflow-x-hidden">
        <div class="row gy-2">
            <div class="col-lg-8">
                <div class="input-group">
                    <?= Html::activeTextInput($searchModel, 'freeText', ['class' => 'form-control', 'placeholder' => Yii::t('AdminModule.user', 'Search by name, email, username or exact id.')]); ?>
                    <button class="btn btn-light" type="submit"><i class="fa fa-search"></i></button>
                </div>
            </div>
            <div class="col-lg-4 usersearch-statuses">
                <?= Html::activeDropDownList($searchModel, 'status', $searchModel->getStatusAttributes(), ['class' => 'form-control', 'data-action-change' => 'ui.form.submit']); ?>
            </div>
        </div>
    </div>
    <?php ActiveForm::end(); ?>

    <div class="table-responsive">
        <?= GridView::widget([
            'dataProvider' => $dataProvider,
            'summary' => '',
            'columns' => [
                ['class' => ImageColumn::class],
                ['class' => DisplayNameColumn::class],
                [
                    'attribute' => 'email',
                    'format' => 'email',
                ],
                [
                    'attribute' => 'last_login',
                    'label' => Yii::t('AdminModule.user', 'Last login'),
                    'format' => 'raw',
                    'options' => ['style' => 'width:120px;'],
                    'value' => function ($data) {
                        if ($data->last_login == null) {
                            return Yii::t('AdminModule.user', 'never');
                        }
                        $lastLogin = new DateTime($data->last_login, new DateTimeZone(Yii::$app->timeZone));
                        return Html::tag('time', Html::encode($lastLogin->format('M j, Y')), [
                            'datetime' => $lastLogin->format('c'),
                            'title' => $lastLogin->format('M j, Y, g:i A T'),
                            'aria-label' => $lastLogin->format('M j, Y, g:i A T'),
                        ]);
                    },
                ],
                ['class' => UserActionColumn::class],
            ],
        ]); ?>
    </div>
    <?php if ($showPendingRegistrations): ?>
        <br/>
        <div class="clearfix">
            <?= Button::light(Yii::t('AdminModule.user', 'List pending registrations'))->link(Url::to(['/admin/pending-registrations']))->right()->sm() ?>
        </div>
    <?php endif; ?>
</div>
