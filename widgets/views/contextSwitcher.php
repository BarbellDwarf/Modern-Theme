<?php

use yii\helpers\Html;
use yii\helpers\Url;
use humhub\modules\space\widgets\Image as SpaceImage;

/* @var $user \humhub\modules\user\models\User */
/* @var $spaces array */
/* @var $recentItems array */
/* @var $recentSpacesByGuid array */
/* @var $dashboardUrl string */
/* @var $profileUrl string */
/* @var $spacesDirectoryUrl string */
/* @var $currentContext string */
/* @var $currentSpace \humhub\modules\space\models\Space|null */
/* @var $currentRoute string */
?>
<li class="nav-item context-switcher" id="context-switcher">

    <!-- Toggle Button -->
    <button class="context-switcher-button"
            type="button"
            aria-haspopup="true"
            aria-expanded="false"
            aria-controls="context-switcher-menu"
            id="context-switcher-btn">
        <span class="context-icon">
            <?php if ($currentSpace): ?>
                <?= SpaceImage::widget([
                    'space' => $currentSpace,
                    'width' => 32,
                    'link' => false,
                    'htmlOptions' => [
                        'class' => 'context-space-image',
                        'alt' => Html::encode($currentSpace->name),
                    ],
                ]) ?>
            <?php elseif ($currentContext === 'profile'): ?>
                <?= Html::img($user->getProfileImage()->getUrl(), [
                    'class' => 'context-user-image',
                    'alt' => Yii::t('base', 'Profile'),
                ]) ?>
            <?php elseif ($currentContext === 'people'): ?>
                <i class="fa fa-users" aria-hidden="true"></i>
            <?php elseif ($currentContext === 'mail'): ?>
                <i class="fa fa-envelope" aria-hidden="true"></i>
            <?php elseif ($currentContext === 'calendar'): ?>
                <i class="fa fa-calendar" aria-hidden="true"></i>
            <?php elseif ($currentContext === 'admin'): ?>
                <i class="fa fa-cog" aria-hidden="true"></i>
            <?php elseif ($currentContext === 'search'): ?>
                <i class="fa fa-search" aria-hidden="true"></i>
            <?php elseif ($currentContext === 'notifications'): ?>
                <i class="fa fa-bell" aria-hidden="true"></i>
            <?php elseif ($currentContext === 'marketplace'): ?>
                <i class="fa fa-shopping-bag" aria-hidden="true"></i>
            <?php elseif ($currentContext === 'spaces'): ?>
                <i class="fa fa-compass" aria-hidden="true"></i>
            <?php elseif ($currentContext === ''): ?>
                <i class="fa fa-compass" aria-hidden="true"></i>
            <?php else: ?>
                <span class="context-initial">
                    D
                </span>
            <?php endif; ?>
        </span>
        <?php
        if ($currentContext === 'dashboard') {
            $buttonLabel = 'Dashboard';
        } elseif ($currentContext === 'space' && $currentSpace) {
            $buttonLabel = $currentSpace->name;
        } elseif ($currentContext === 'space') {
            $buttonLabel = 'Space';
        } elseif ($currentContext === 'people') {
            $buttonLabel = 'Directory';
        } elseif ($currentContext === 'mail') {
            $buttonLabel = Yii::t('base', 'Messages');
        } elseif ($currentContext === 'calendar') {
            $buttonLabel = Yii::t('base', 'Calendar');
        } elseif ($currentContext === 'admin') {
            $buttonLabel = Yii::t('base', 'Administration');
        } elseif ($currentContext === 'search') {
            $buttonLabel = Yii::t('base', 'Search');
        } elseif ($currentContext === 'notifications') {
            $buttonLabel = Yii::t('base', 'Notifications');
        } elseif ($currentContext === 'marketplace') {
            $buttonLabel = Yii::t('base', 'Marketplace');
        } elseif ($currentContext === 'spaces') {
            $buttonLabel = Yii::t('SpaceModule.base', 'Spaces');
        } elseif ($currentContext === 'profile') {
            $buttonLabel = $user->displayName ?? 'Navigate';
        } else {
            $buttonLabel = 'Navigate';
        }
        ?>
        <span class="context-label" data-default="<?= Html::encode($buttonLabel) ?>">
            <?= Html::encode($buttonLabel) ?>
        </span>
        <span class="dropdown-arrow">
            <i class="fa fa-chevron-down"></i>
        </span>
    </button>

    <!-- Dropdown Menu -->
    <div class="context-switcher-menu"
         id="context-switcher-menu"
         role="listbox"
         aria-labelledby="context-switcher-btn"
          style="visibility:hidden;opacity:0;pointer-events:none" aria-hidden="true">

        <div class="context-mobile-header">
            <button type="button" class="context-mobile-close" data-mt2026-context-close aria-label="Close navigation">
                <i class="fa fa-arrow-left" aria-hidden="true"></i>
            </button>
            <span class="context-mobile-title">Navigate</span>
        </div>

        <!-- Search -->
        <div class="context-search">
            <input type="search"
                   placeholder="Search spaces &amp; people..."
                   aria-label="Search navigation"
                   id="context-search-input"
                   autocomplete="off">
        </div>

        <a id="context-search-all" class="context-search-all" href="<?= Html::encode(Url::to(['/content/search'])) ?>">
            <i class="fa fa-search" aria-hidden="true"></i>
            <span class="context-search-all-label">Search all content</span>
        </a>

        <div class="context-section">
            <div class="section-header">General</div>
            <div class="section-items" id="context-general-list">
                <a href="<?= Html::encode($dashboardUrl ?? Url::to(['/dashboard/dashboard'])) ?>"
                   class="context-item<?= $currentContext === 'dashboard' ? ' active' : '' ?>"
                   role="option"
                   data-search-name="dashboard home">
                    <span class="item-icon"><i class="fa fa-dashboard"></i></span>
                    <span class="item-label">
                        <span class="item-name"><?= Yii::t('base', 'Dashboard') ?></span>
                    </span>
                </a>
                <a href="<?= Html::encode($spacesDirectoryUrl ?? Url::to(['/space/spaces'])) ?>"
                   class="context-item<?= $currentContext === 'spaces' ? ' active' : '' ?>"
                   role="option"
                   data-search-name="spaces discover directory">
                    <span class="item-icon"><i class="fa fa-compass"></i></span>
                    <span class="item-label">
                        <span class="item-name"><?= Yii::t('SpaceModule.base', 'Spaces') ?></span>
                    </span>
                </a>
                <a href="<?= Html::encode(Url::to(['/user/people'])) ?>"
                   class="context-item<?= $currentContext === 'people' ? ' active' : '' ?>"
                   role="option"
                   data-context-key="people"
                   data-search-name="people directory members">
                    <span class="item-icon"><i class="fa fa-users"></i></span>
                    <span class="item-label">
                        <span class="item-name"><?= Yii::t('base', 'Directory') ?></span>
                    </span>
                </a>
                <a href="<?= Html::encode($profileUrl ?? Url::to(['/user/profile'])) ?>"
                   class="context-item<?= $currentContext === 'profile' ? ' active' : '' ?>"
                   role="option"
                   data-search-name="profile account me">
                    <span class="item-icon">
                        <?= Html::img($user->getProfileImage()->getUrl(), ['class' => 'context-user-image', 'alt' => Yii::t('base', 'Profile')]) ?>
                    </span>
                    <span class="item-label">
                        <span class="item-name"><?= Yii::t('base', 'Profile') ?></span>
                    </span>
                </a>
            </div>
        </div>

        <!-- My Spaces Section (only if user has spaces) -->
        <?php if (!empty($spaces)): ?>
        <div class="context-section">
            <div class="section-header">My Spaces</div>
            <div class="section-items" id="context-spaces-list">
                <?php foreach ($spaces as $space): ?>
                <a href="<?= $space->createUrl() ?>"
                   class="context-item<?= ($currentSpace && (int)$currentSpace->id === (int)$space->id) ? ' active' : '' ?>"
                   role="option"
                    data-search-name="<?= Html::encode($space->name) ?>">
                    <span class="item-icon">
                        <?= SpaceImage::widget([
                            'space' => $space,
                            'width' => 30,
                            'link' => false,
                            'htmlOptions' => [
                                'class' => 'context-space-image',
                                'alt' => Html::encode($space->name),
                            ],
                        ]) ?>
                    </span>
                    <span class="item-label">
                        <span class="item-name"><?= Html::encode($space->name) ?></span>
                        <?php if (!empty($space->description)): ?>
                        <span class="item-meta"><?= Html::encode(\yii\helpers\StringHelper::truncate($space->description, 40)) ?></span>
                        <?php endif; ?>
                    </span>
                </a>
                <?php endforeach; ?>
            </div>
        </div>
        <?php else: ?>
        <div class="context-section">
            <p class="context-no-spaces">You have not joined any spaces yet.</p>
        </div>
        <?php endif; ?>

        <?php if (!empty($recentItems)): ?>
        <div class="context-section">
            <div class="section-header">Recent</div>
            <div class="section-items" id="context-recent-list">
                <?php foreach ($recentItems as $item): ?>
                    <?php
                    if ($currentSpace
                        && ($item['context'] ?? '') === 'space'
                        && ($item['spaceGuid'] ?? null) === $currentSpace->guid) {
                        continue;
                    }
                    ?>
                    <a href="<?= Html::encode($item['url'] ?? '#') ?>"
                       class="context-item"
                       role="option"
                       data-search-name="<?= Html::encode($item['label'] ?? '') ?>">
                        <span class="item-icon">
                            <?php
                            $recentSpace = null;
                            if (($item['context'] ?? '') === 'space' && !empty($item['spaceGuid'])) {
                                $recentSpace = $recentSpacesByGuid[$item['spaceGuid']] ?? null;
                            }
                            $isProfileRecent = (($item['context'] ?? '') === 'profile');
                            ?>
                            <?php if ($recentSpace): ?>
                                <?= SpaceImage::widget([
                                    'space' => $recentSpace,
                                    'width' => 30,
                                    'link' => false,
                                    'htmlOptions' => [
                                        'class' => 'context-space-image',
                                        'alt' => Html::encode($item['label'] ?? ''),
                                    ],
                                ]) ?>
                            <?php elseif ($isProfileRecent): ?>
                                <?= Html::img($user->getProfileImage()->getUrl(), ['class' => 'context-user-image', 'alt' => Yii::t('base', 'Profile')]) ?>
                            <?php else: ?>
                                <i class="fa fa-<?= Html::encode($item['icon'] ?? 'clock-o') ?>"></i>
                            <?php endif; ?>
                        </span>
                        <span class="item-label">
                            <span class="item-name"><?= Html::encode($item['label'] ?? 'Recent') ?></span>
                        </span>
                    </a>
                <?php endforeach; ?>
            </div>
        </div>
        <?php endif; ?>

        <div class="context-no-results" data-mt2026-context-no-results role="status" hidden>No matches found.</div>

        <!-- Keyboard hint footer -->
        <div class="keyboard-hint">
            <kbd>⌘</kbd><kbd>K</kbd> to open &nbsp;·&nbsp; <kbd>↑↓</kbd> navigate &nbsp;·&nbsp; <kbd>Esc</kbd> close
        </div>

    </div>
</li>
