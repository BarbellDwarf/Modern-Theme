<?php

/**
 * Modern Theme — Color Palette Configuration
 *
 * @var \humhub\components\View $this
 * @var array $palettes
 * @var array $currentColors
 * @var string $peopleNavLabel
 * @var array $mobileNavLabels
 * @var bool $mobileMoreAutoModules
 * @var string $mobileMoreHiddenModuleIds
 * @var int $dashboardComposerSpaceId
 * @var \humhub\modules\space\models\Space[] $composerSpaces
 * @var array|null $paletteUndo
 */

use humhub\modules\modernTheme\controllers\ConfigController;
use yii\helpers\Html;
use yii\helpers\Url;

$this->setPageTitle('Modern Theme Settings');

$swatch = function (string $color, string $title = '') {
    return Html::tag('span', '', [
        'title' => $title ?: $color,
        'class' => 'mt2026-config-swatch',
        'aria-hidden' => 'true',
        'style' => "background:{$color};",
    ]);
};

$previewKeys = ['primary', 'accent', 'secondary', 'success', 'danger'];
?>

<h1 class="mt2026-config-page-title"><?= Yii::t('ModernTheme.config', 'Modern Theme Settings') ?></h1>

<div class="mt2026-config-tabs">
    <ul class="nav nav-tabs mt2026-config-tabs-nav" id="mt2026-config-tabs" role="tablist">
        <li class="nav-item" role="presentation">
            <button class="nav-link active" id="mt2026-tab-palettes-btn" data-bs-toggle="tab" data-bs-target="#mt2026-tab-palettes" type="button" role="tab" aria-controls="mt2026-tab-palettes" aria-selected="true" tabindex="0">
                <i class="fa fa-paint-brush" aria-hidden="true"></i> <?= Yii::t('ModernTheme.config', 'Palettes') ?>
            </button>
        </li>
        <li class="nav-item" role="presentation">
            <button class="nav-link" id="mt2026-tab-navigation-btn" data-bs-toggle="tab" data-bs-target="#mt2026-tab-navigation" type="button" role="tab" aria-controls="mt2026-tab-navigation" aria-selected="false" tabindex="-1">
                <i class="fa fa-mobile" aria-hidden="true"></i> <?= Yii::t('ModernTheme.config', 'Navigation') ?>
            </button>
        </li>
        <li class="nav-item" role="presentation">
            <button class="nav-link" id="mt2026-tab-messages-btn" data-bs-toggle="tab" data-bs-target="#mt2026-tab-messages" type="button" role="tab" aria-controls="mt2026-tab-messages" aria-selected="false" tabindex="-1">
                <i class="fa fa-envelope" aria-hidden="true"></i> <?= Yii::t('ModernTheme.config', 'Messages') ?>
            </button>
        </li>
        <li class="nav-item" role="presentation">
            <button class="nav-link" id="mt2026-tab-composer-btn" data-bs-toggle="tab" data-bs-target="#mt2026-tab-composer" type="button" role="tab" aria-controls="mt2026-tab-composer" aria-selected="false" tabindex="-1">
                <i class="fa fa-pencil-square-o" aria-hidden="true"></i> <?= Yii::t('ModernTheme.config', 'Composer') ?>
            </button>
        </li>
    </ul>

    <div class="tab-content mt2026-config-tab-content">
        <div class="tab-pane fade show active" id="mt2026-tab-palettes" role="tabpanel" aria-labelledby="mt2026-tab-palettes-btn" tabindex="0">
<div class="panel panel-default">
    <div class="panel-heading">
        <strong><i class="fa fa-paint-brush"></i> <?= Yii::t('ModernTheme.config', 'Modern Theme — Color Palettes') ?></strong>
        <div class="text-muted mt2026-config-meta-text">
            Select a predefined color palette to apply to the theme. Changes are applied immediately and rebuild the theme CSS.
        </div>
    </div>

    <div class="panel-body">

        <?php if (!empty($paletteUndo)): ?>
            <div class="alert alert-success mt2026-config-palette-undo">
                <p><?= Yii::t('ModernTheme.config', 'Palette applied.') ?></p>
                <form method="post" action="<?= Url::to(['/modern-theme/config']) ?>">
                    <input type="hidden" name="<?= Yii::$app->request->csrfParam ?>" value="<?= Yii::$app->request->csrfToken ?>">
                    <input type="hidden" name="undoPalette" value="1">
                    <button type="submit" class="btn btn-default btn-sm">
                        <?= Yii::t('ModernTheme.config', 'Undo last palette change') ?>
                    </button>
                </form>
            </div>
        <?php endif; ?>

        <!-- Current colors indicator -->
        <div class="well well-sm mt2026-config-current-well">
            <strong><?= Yii::t('ModernTheme.config', 'Current active colors:') ?></strong>
            <span class="mt2026-config-current-colors">
                <?php foreach ($currentColors as $key => $hex): ?>
                    <?= $swatch($hex, ucfirst($key) . ': ' . $hex) ?>
                <?php endforeach; ?>
            </span>
            <small class="text-muted mt2026-config-current-colors"><?= Yii::t('ModernTheme.config', 'Primary · Accent · Secondary · Success · Danger') ?></small>
        </div>

        <!-- Palette grid -->
        <div class="mt2026-config-palette-grid">
            <?php foreach ($palettes as $key => $palette): ?>
                <?php
                    $colors = $palette['colors'];
                    $isActive = ($colors['primary'] === $currentColors['primary']
                        && $colors['accent'] === ($currentColors['accent'] ?? '')
                        && $colors['secondary'] === ($currentColors['secondary'] ?? ''));
                ?>
                <div class="panel panel-default mt2026-config-palette-card <?= $isActive ? 'active' : '' ?>" <?= $isActive ? 'aria-current="true"' : '' ?>>
                    <div class="panel-body mt2026-config-palette-body">
                        <div class="mt2026-config-palette-header">
                            <strong class="mt2026-config-palette-header-title"><?= Html::encode($palette['label']) ?></strong>
                            <?php if ($isActive): ?>
                                <span class="label label-primary mt2026-config-active-badge" title="<?= Html::encode('Active: ' . $palette['label']) ?>"><?= Yii::t('ModernTheme.config', 'Active') ?></span>
                            <?php endif; ?>
                        </div>

                        <!-- Color swatches row -->
                        <div class="mt2026-config-swatches-row">
                            <?php foreach ($previewKeys as $colorKey): ?>
                                <?php if (isset($colors[$colorKey])): ?>
                                    <?= $swatch($colors[$colorKey], ucfirst($colorKey) . ': ' . $colors[$colorKey]) ?>
                                <?php endif; ?>
                            <?php endforeach; ?>
                            <!-- light/dark preview strips -->
                            <span title="Light: <?= Html::encode($colors['light'] ?? '') ?>"
                                  class="mt2026-config-swatch--square"
                                  aria-hidden="true"
                                  style="background:<?= Html::encode($colors['light'] ?? '#fff') ?>;"></span>
                            <span title="Dark: <?= Html::encode($colors['dark'] ?? '') ?>"
                                  class="mt2026-config-swatch--square"
                                  aria-hidden="true"
                                  style="background:<?= Html::encode($colors['dark'] ?? '#000') ?>;"></span>
                        </div>

                        <!-- Color hex labels -->
                        <div class="mt2026-config-hex-labels">
                            <span title="Primary">P:</span> <code><?= Html::encode($colors['primary']) ?></code> &nbsp;
                            <span title="Accent">A:</span> <code><?= Html::encode($colors['accent'] ?? '') ?></code>
                        </div>

                        <!-- Apply form -->
                        <?php if (!$isActive): ?>
                            <form method="post" action="<?= Url::to(['/modern-theme/config']) ?>" data-ui-addition="acknowledgeForm">
                                <input type="hidden" name="<?= Yii::$app->request->csrfParam ?>" value="<?= Yii::$app->request->csrfToken ?>">
                                <input type="hidden" name="palette" value="<?= Html::encode($key) ?>">
                                <button type="submit" class="btn btn-primary btn-sm mt2026-apply-palette-btn" style="width:100%;">
                                    <i class="fa fa-check" aria-hidden="true"></i> <?= Html::encode(Yii::t('ModernTheme.config', 'Apply {palette}', ['palette' => $palette['label']])) ?>
                                </button>
                                <div class="mt2026-palette-confirm-actions" hidden style="margin-top:8px;">
                                    <button type="submit" class="btn btn-warning btn-sm mt2026-confirm-palette-btn" style="width:100%;">
                                        <?= Html::encode(Yii::t('ModernTheme.config', 'Confirm apply {palette}', ['palette' => $palette['label']])) ?>
                                    </button>
                                    <button type="button" class="btn btn-default btn-sm mt2026-cancel-palette-btn" style="width:100%; margin-top:6px;">
                                        <?= Yii::t('ModernTheme.config', 'Cancel') ?>
                                    </button>
                                </div>
                            </form>
                        <?php else: ?>
                            <button class="btn btn-default btn-sm" style="width:100%;" disabled>
                                <i class="fa fa-check-circle"></i> <?= Yii::t('ModernTheme.config', 'Currently Active') ?>
                            </button>
                        <?php endif; ?>
                    </div>
                </div>
            <?php endforeach; ?>
        </div>

        <div class="alert alert-info" style="margin-top:20px;">
            <i class="fa fa-info-circle"></i>
            After applying a palette, you can fine-tune individual colors in
            <a href="<?= Url::to(['/admin/setting/design']) ?>">Admin &rsaquo; Settings &rsaquo; Design</a>.
        </div>

    </div>
</div>
        </div>

        <div class="tab-pane fade" id="mt2026-tab-navigation" role="tabpanel" aria-labelledby="mt2026-tab-navigation-btn" tabindex="0">
<!-- Mobile Navigation Settings -->
<div class="panel panel-default mt2026-config-section">
    <div class="panel-heading">
        <strong><i class="fa fa-mobile"></i> <?= Yii::t('ModernTheme.config', 'Mobile Navigation Settings') ?></strong>
        <div class="text-muted mt2026-config-meta-text">
            Customize mobile nav labels and control which module links are auto-added under More.
        </div>
    </div>
    <div class="panel-body">
        <form method="post" action="<?= Url::to(['/modern-theme/config']) ?>" data-ui-addition="acknowledgeForm">
            <input type="hidden" name="<?= Yii::$app->request->csrfParam ?>" value="<?= Yii::$app->request->csrfToken ?>">
            <input type="hidden" name="mobileNavSettingsSubmit" value="1">

            <div class="row">
                <div class="col-md-4">
                    <div class="form-group">
                        <label for="mobileNavLabel_home"><?= Yii::t('ModernTheme.config', 'Home label') ?></label>
                        <input type="text" id="mobileNavLabel_home" name="mobileNavLabel_home" class="form-control"
                               value="<?= Html::encode($mobileNavLabels['home'] ?? 'Home') ?>" maxlength="24">
                    </div>
                </div>
                <div class="col-md-4">
                    <div class="form-group">
                        <label for="mobileNavLabel_spaces"><?= Yii::t('ModernTheme.config', 'Spaces label') ?></label>
                        <input type="text" id="mobileNavLabel_spaces" name="mobileNavLabel_spaces" class="form-control"
                               value="<?= Html::encode($mobileNavLabels['spaces'] ?? 'Spaces') ?>" maxlength="24">
                    </div>
                </div>
                <div class="col-md-4">
                    <div class="form-group">
                        <label for="mobileNavLabel_notifications"><?= Yii::t('ModernTheme.config', 'Notifications label') ?></label>
                        <input type="text" id="mobileNavLabel_notifications" name="mobileNavLabel_notifications" class="form-control"
                               value="<?= Html::encode($mobileNavLabels['notifications'] ?? 'Notifications') ?>" maxlength="24">
                    </div>
                </div>
                <div class="col-md-4">
                    <div class="form-group">
                        <label for="mobileNavLabel_more"><?= Yii::t('ModernTheme.config', 'More label') ?></label>
                        <input type="text" id="mobileNavLabel_more" name="mobileNavLabel_more" class="form-control"
                               value="<?= Html::encode($mobileNavLabels['more'] ?? 'More') ?>" maxlength="24">
                    </div>
                </div>
            </div>

            <hr>

            <div class="form-group" style="max-width:520px;">
                <label for="mobileHeaderTitle"><?= Yii::t('ModernTheme.config', 'Mobile header title') ?></label>
                <input type="text" id="mobileHeaderTitle" name="mobileHeaderTitle" class="form-control"
                       value="<?= Html::encode($mobileHeaderTitle) ?>" maxlength="40"
                       placeholder="<?= Html::encode(Yii::$app->name) ?>">
                <p class="help-block">
                    Shown in the mobile header instead of the site name. Leave empty to use the site name.
                </p>
            </div>

            <div class="checkbox">
                <label>
                    <input type="checkbox" name="mobileMoreAutoModules" value="1" <?= $mobileMoreAutoModules ? 'checked' : '' ?>>
                    <?= Yii::t('ModernTheme.config', 'Auto-add enabled top-menu modules to') ?> <strong><?= Yii::t('ModernTheme.config', 'More') ?></strong>
                </label>
            </div>

            <div class="form-group" style="max-width:520px;">
                <label for="mobileMoreHiddenModuleIds"><?= Yii::t('ModernTheme.config', 'Hide module IDs from auto-add') ?></label>
                <input type="text" id="mobileMoreHiddenModuleIds" name="mobileMoreHiddenModuleIds" class="form-control"
                       value="<?= Html::encode($mobileMoreHiddenModuleIds) ?>" placeholder="calendar, usermap, wiki">
                <p class="help-block">
                    Comma-separated module IDs to exclude from auto-added More links.
                </p>
            </div>

            <button type="submit" class="btn btn-primary btn-sm">
                <i class="fa fa-save"></i> <?= Yii::t('ModernTheme.config', 'Save Mobile Navigation Settings') ?>
            </button>
        </form>
    </div>
</div>

<!-- Navigation Labels Settings -->
<div class="panel panel-default mt2026-config-section">
    <div class="panel-heading">
        <strong><i class="fa fa-tag"></i> <?= Yii::t('ModernTheme.config', 'Navigation Labels') ?></strong>
        <div class="text-muted mt2026-config-meta-text">
            Customize the label for the People/Directory navigation item in the topbar and mobile nav.
        </div>
    </div>
    <div class="panel-body">
        <form method="post" action="<?= Url::to(['/modern-theme/config']) ?>" data-ui-addition="acknowledgeForm">
            <input type="hidden" name="<?= Yii::$app->request->csrfParam ?>" value="<?= Yii::$app->request->csrfToken ?>">
            <div class="form-group">
                <label for="peopleNavLabel" class="control-label">
                    <?= Yii::t('ModernTheme.config', '"People" tab label') ?>
                </label>
                <input type="text"
                       id="peopleNavLabel"
                       name="peopleNavLabel"
                       class="form-control"
                       style="max-width:320px;"
                       value="<?= Html::encode($peopleNavLabel) ?>"
                       placeholder="People"
                       maxlength="40">
                <p class="help-block">
                    Leave blank or set to <strong>People</strong> to use the default. Example: <em>Directory</em>.
                </p>
            </div>
            <button type="submit" class="btn btn-primary btn-sm">
                <i class="fa fa-save"></i> <?= Yii::t('ModernTheme.config', 'Save Label') ?>
            </button>
        </form>
    </div>
</div>
        </div>

        <div class="tab-pane fade" id="mt2026-tab-messages" role="tabpanel" aria-labelledby="mt2026-tab-messages-btn" tabindex="0">
<!-- Message settings -->
<div class="panel panel-default mt2026-config-section">
    <div class="panel-heading">
        <strong><i class="fa fa-envelope"></i> <?= Yii::t('ModernTheme.config', 'Message settings') ?></strong>
        <div class="text-muted mt2026-config-meta-text">
            Configure the messaging experience.
        </div>
    </div>
    <div class="panel-body">
        <form method="post" action="<?= Url::to(['/modern-theme/config']) ?>" data-ui-addition="acknowledgeForm">
            <input type="hidden" name="<?= Yii::$app->request->csrfParam ?>" value="<?= Yii::$app->request->csrfToken ?>">
            <input type="hidden" name="mailSettingsSubmit" value="1">

            <div class="checkbox">
                <label>
                    <input type="checkbox" name="mailEnterToSend" value="1" <?= ConfigController::isMailEnterToSendEnabled() ? 'checked' : '' ?>>
                    <strong><?= Yii::t('ModernTheme.config', 'Enter to send') ?></strong>
                    <p class="help-block mt2026-config-help-block">
                        Press Enter to send a message (Ctrl+Enter for new line). Disable to use Enter for new lines.
                    </p>
                </label>
            </div>

            <div class="form-group" style="margin-top:16px;">
                <label for="mailFontScale"><strong><?= Yii::t('ModernTheme.config', 'Font size') ?></strong></label>
                <select id="mailFontScale" name="mailFontScale" class="form-control" style="max-width:200px;">
                    <option value="100" <?= ConfigController::getMailFontScale() === 100 ? 'selected' : '' ?>>100%</option>
                    <option value="115" <?= ConfigController::getMailFontScale() === 115 ? 'selected' : '' ?>>115%</option>
                    <option value="130" <?= ConfigController::getMailFontScale() === 130 ? 'selected' : '' ?>>130%</option>
                    <option value="150" <?= ConfigController::getMailFontScale() === 150 ? 'selected' : '' ?>>150%</option>
                </select>
                <p class="help-block mt2026-config-sub-text">
                    Scale the message text size for better readability.
                </p>
            </div>

            <div class="checkbox">
                <label>
                    <input type="checkbox" name="mailFormattingBar" value="1" <?= ConfigController::isMailFormattingBarEnabled() ? 'checked' : '' ?>>
                    <strong><?= Yii::t('ModernTheme.config', 'Formatting toolbar') ?></strong>
                    <p class="help-block mt2026-config-help-block">
                        Show the bold/italic/link formatting toolbar in the message composer.
                    </p>
                </label>
            </div>

            <button type="submit" class="btn btn-primary btn-sm" style="margin-top:8px;">
                <i class="fa fa-save"></i> <?= Yii::t('ModernTheme.config', 'Save message settings') ?>
            </button>
        </form>
    </div>
</div>
        </div>

        <div class="tab-pane fade" id="mt2026-tab-composer" role="tabpanel" aria-labelledby="mt2026-tab-composer-btn" tabindex="0">
<!-- Dashboard Composer Settings -->
<div class="panel panel-default mt2026-config-section">
    <div class="panel-heading">
        <strong><i class="fa fa-pencil-square-o"></i> <?= Yii::t('ModernTheme.config', 'Dashboard Composer') ?></strong>
        <div class="text-muted mt2026-config-meta-text">
            Choose where posts made from the dashboard composer are published.
        </div>
    </div>
    <div class="panel-body">
        <form method="post" action="<?= Url::to(['/modern-theme/config']) ?>" data-ui-addition="acknowledgeForm">
            <input type="hidden" name="<?= Yii::$app->request->csrfParam ?>" value="<?= Yii::$app->request->csrfToken ?>">
            <input type="hidden" name="dashboardComposerSubmit" value="1">

            <div class="form-group">
                <label for="dashboardComposerSpaceId" class="control-label">
                    <?= Yii::t('ModernTheme.config', 'Post to') ?>
                </label>
                <select id="dashboardComposerSpaceId" name="dashboardComposerSpaceId" class="form-control" style="max-width:360px;">
                    <option value="0" <?= $dashboardComposerSpaceId === 0 ? 'selected' : '' ?>>
                        <?= Yii::t('ModernTheme.config', 'Automatic (most recently visited space)') ?>
                    </option>
                    <?php foreach ($composerSpaces as $space): ?>
                        <option value="<?= (int)$space->id ?>" <?= $dashboardComposerSpaceId === (int)$space->id ? 'selected' : '' ?>>
                            <?= Html::encode($space->name) ?>
                        </option>
                    <?php endforeach; ?>
                </select>
                <p class="help-block mt2026-config-sub-text">
                    Users who cannot post in the selected space fall back to Automatic.
                </p>
            </div>

            <button type="submit" class="btn btn-primary btn-sm">
                <i class="fa fa-save"></i> <?= Yii::t('ModernTheme.config', 'Save Composer Settings') ?>
            </button>
        </form>
    </div>
</div>
        </div>
    </div>
</div>

<script>
(function () {
    'use strict';

    var scrollKey = 'mt2026-config-scroll';

    function setActiveTab(trigger) {
        var list = trigger.closest('[role="tablist"]');
        if (!list) return;
        var triggers = list.querySelectorAll('[data-bs-toggle="tab"]');
        Array.prototype.forEach.call(triggers, function (btn) {
            var targetSelector = btn.getAttribute('data-bs-target');
            var target = targetSelector ? document.querySelector(targetSelector) : null;
            var selected = btn === trigger;
            btn.classList.toggle('active', selected);
            btn.setAttribute('aria-selected', selected ? 'true' : 'false');
            btn.setAttribute('tabindex', selected ? '0' : '-1');
            if (target) {
                target.classList.toggle('active', selected);
                target.classList.toggle('show', selected);
            }
        });
    }

    function getHashPane() {
        var hash = window.location.hash;
        if (!hash || !/^#[A-Za-z0-9_-]+$/.test(hash)) return null;
        var pane = document.getElementById(hash.slice(1));
        return pane && pane.classList.contains('tab-pane') ? pane : null;
    }

    function activateHashTab() {
        var pane = getHashPane();
        if (!pane) return false;
        var trigger = document.querySelector('[data-bs-target="#' + pane.id + '"]');
        if (!trigger) return false;
        if (!pane.classList.contains('active')) {
            setActiveTab(trigger);
        }
        return true;
    }

    function clearSavedScroll() {
        try {
            sessionStorage.removeItem(scrollKey);
        } catch (err) {}
    }

    function restoreSavedScroll(final) {
        var raw = null;
        try {
            raw = sessionStorage.getItem(scrollKey);
        } catch (err) {
            return;
        }
        if (!raw) return;
        var data = null;
        try {
            data = JSON.parse(raw);
        } catch (err) {
            clearSavedScroll();
            return;
        }
        if (!data || typeof data.y !== 'number' || !isFinite(data.y)) {
            clearSavedScroll();
            return;
        }
        var activePane = document.querySelector('.mt2026-config-tab-content .tab-pane.active');
        var hashPane = getHashPane();
        var hashActive = !!(hashPane && hashPane.classList.contains('active'));
        var tabMatches = !!(data.tab && activePane && activePane.id === data.tab);
        if (!hashActive && !tabMatches) {
            if (final) clearSavedScroll();
            return;
        }
        window.scrollTo(0, data.y);
        if (final) clearSavedScroll();
    }

    function scheduleScrollRestore() {
        activateHashTab();
        restoreSavedScroll(false);
        requestAnimationFrame(function () {
            restoreSavedScroll(false);
        });
        setTimeout(function () {
            restoreSavedScroll(true);
        }, 150);
    }

    activateHashTab();

    if (document.readyState === 'complete') {
        setTimeout(scheduleScrollRestore, 0);
    } else {
        window.addEventListener('load', scheduleScrollRestore);
    }

    window.addEventListener('submit', function (event) {
        var form = event.target;
        if (!form || !form.closest || !form.closest('.mt2026-config-tabs')) return;
        var pane = form.closest('.tab-pane');
        try {
            sessionStorage.setItem(scrollKey, JSON.stringify({
                y: window.scrollY,
                tab: pane ? pane.id : ''
            }));
        } catch (err) {}
    }, true);

    document.addEventListener('click', function (event) {
        var target = event.target && event.target.closest ? event.target : event.target.parentElement;
        if (!target || !target.closest) return;

        var apply = target.closest('.mt2026-apply-palette-btn');
        if (apply) {
            event.preventDefault();
            var form = apply.closest('form');
            var confirmBox = form ? form.querySelector('.mt2026-palette-confirm-actions') : null;
            if (confirmBox) {
                apply.hidden = true;
                confirmBox.hidden = false;
            }
            return;
        }

        var cancel = target.closest('.mt2026-cancel-palette-btn');
        if (cancel) {
            event.preventDefault();
            var cancelForm = cancel.closest('form');
            var cancelBox = cancelForm ? cancelForm.querySelector('.mt2026-palette-confirm-actions') : null;
            var applyBtn = cancelForm ? cancelForm.querySelector('.mt2026-apply-palette-btn') : null;
            if (cancelBox && applyBtn) {
                cancelBox.hidden = true;
                applyBtn.hidden = false;
            }
        }
    });
})();
</script>
