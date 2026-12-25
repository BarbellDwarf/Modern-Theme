<?php

namespace humhub\modules\modernTheme\widgets;

use humhub\modules\space\models\Membership;
use humhub\modules\space\models\Space;
use Yii;
use yii\base\Widget;
use yii\helpers\Url;

class ContextSwitcher extends Widget
{
    /** Max spaces to show in the menu */
    public int $maxSpaces = 10;
    private const RECENT_HISTORY_LIMIT = 5;
    private const RECENT_RETENTION_DAYS = 3;

    public function run(): string
    {
        if (Yii::$app->user->isGuest) {
            return '';
        }

        $user = Yii::$app->user->getIdentity();
        $currentRoute = Yii::$app->controller->route ?? '';
        $currentSpace = $this->getCurrentSpace();

        $currentContext = $this->detectCurrentContext($currentRoute);
        $this->trackRecentContext($currentContext, $currentRoute, $currentSpace);
        $spaces = $this->getUserSpaces($user);
        $recentItems = $this->getRecentItems();
        $recentSpacesByGuid = $this->getRecentSpacesByGuid($recentItems);
        $profileUrl = method_exists($user, 'getUrl') ? $user->getUrl() : Url::to(['/user/profile']);
        $spacesDirectoryUrl = Url::to(['/space/spaces']);

        return $this->render('contextSwitcher', [
            'user' => $user,
            'spaces' => $spaces,
            'recentItems' => $recentItems,
            'recentSpacesByGuid' => $recentSpacesByGuid,
            'dashboardUrl' => Url::to(['/dashboard/dashboard']),
            'profileUrl' => $profileUrl,
            'spacesDirectoryUrl' => $spacesDirectoryUrl,
            'currentSpace' => $currentSpace,
            'currentContext' => $currentContext,
            'currentRoute' => $currentRoute,
        ]);
    }

    private function getUserSpaces($user): array
    {
        try {
            if (class_exists('humhub\modules\space\models\Space')) {
                $smTable = Membership::tableName();
                $spTable = Space::tableName();
                $spaces = Space::find()
                    ->innerJoin($smTable . ' sm', 'sm.space_id = ' . $spTable . '.id')
                    ->where(['sm.user_id' => $user->id])
                    ->andWhere(['sm.status' => Membership::STATUS_MEMBER])
                    ->limit($this->maxSpaces)
                    ->all();
                return $spaces;
            }
        } catch (\Exception $e) {
            Yii::error('ContextSwitcher: Failed to get spaces: ' . $e->getMessage(), 'modern-theme');
        }
        return [];
    }

    private function detectCurrentContext(string $route): string
    {
        if (str_contains($route, 'mail')) return 'mail';
        if (str_contains($route, 'calendar')) return 'calendar';
        if (str_contains($route, 'dashboard')) return 'dashboard';
        if (str_starts_with($route, 'admin') || str_contains($route, '/admin')) return 'admin';
        if (str_contains($route, 'content/search') || str_starts_with($route, 'search')) return 'search';
        if (str_contains($route, 'notification')) return 'notifications';
        if (str_contains($route, 'marketplace')) return 'marketplace';
        if (str_contains($route, 'people')) return 'people';
        if (str_contains($route, 'space/spaces')) return 'spaces';
        if (str_contains($route, 'space/')) return 'space';
        if (str_contains($route, 'user/')) return 'profile';
        return '';
    }

    private function getCurrentSpace(): ?Space
    {
        $controller = Yii::$app->controller;

        if ($controller && property_exists($controller, 'contentContainer')) {
            $contentContainer = $controller->contentContainer;
            if ($contentContainer instanceof Space) {
                return $contentContainer;
            }
        }

        return null;
    }

    private function getRecentItems(): array
    {
        if (Yii::$app->user->isGuest) {
            return [];
        }

        $raw = Yii::$app->session->get('mt2026.context.recent', []);
        return $this->normalizeRecentItems(is_array($raw) ? $raw : []);
    }

    private function trackRecentContext(string $context, string $route, ?Space $currentSpace): void
    {
        if (Yii::$app->user->isGuest) {
            return;
        }

        $items = $this->getRecentItems();

        $entry = [
            'context' => $context,
            'route' => $route,
            'url' => $this->normalizeRecentUrl(Yii::$app->request->url),
            'label' => $this->buildRecentLabel($context, $currentSpace),
            'icon' => $this->buildRecentIcon($context),
            'spaceId' => $currentSpace?->id,
            'spaceGuid' => $currentSpace?->guid,
            'visitedAt' => time(),
        ];

        $newItems = $this->normalizeRecentItems(array_merge($items, [$entry]));

        // Only write to session when the recent list actually changes
        if ($newItems !== $items) {
            Yii::$app->session->set('mt2026.context.recent', $newItems);
        }
    }

    /**
     * Ensure recents are canonical and compact:
     * - only one entry per context key (space/profile/dashboard)
     * - remove stale items older than a few days
     * - keep newest entries first, capped by history limit
     */
    private function normalizeRecentItems(array $items): array
    {
        $now = time();
        $cutoff = $now - (self::RECENT_RETENTION_DAYS * 86400);
        $deduped = [];

        foreach ($items as $item) {
            if (!is_array($item)) {
                continue;
            }

            $visitedAt = (int)($item['visitedAt'] ?? $now);
            if ($visitedAt < $cutoff) {
                continue;
            }

            $context = (string)($item['context'] ?? 'dashboard');
            $spaceGuid = isset($item['spaceGuid']) && is_string($item['spaceGuid']) ? $item['spaceGuid'] : null;
            $normalizedUrl = $this->normalizeRecentUrl((string)($item['url'] ?? ''));

            $normalizedItem = [
                'context' => $context,
                'route' => (string)($item['route'] ?? ''),
                'url' => $normalizedUrl,
                'label' => (string)($item['label'] ?? ''),
                'icon' => (string)($item['icon'] ?? ''),
                'spaceId' => isset($item['spaceId']) ? (int)$item['spaceId'] : null,
                'spaceGuid' => $spaceGuid,
                'visitedAt' => $visitedAt,
            ];

            $dedupeKey = $this->buildRecentDedupeKey($normalizedItem);

            if (!isset($deduped[$dedupeKey]) || $visitedAt > (int)$deduped[$dedupeKey]['visitedAt']) {
                $deduped[$dedupeKey] = $normalizedItem;
            }
        }

        $result = array_values($deduped);

        usort($result, static function (array $a, array $b): int {
            return ((int)$b['visitedAt']) <=> ((int)$a['visitedAt']);
        });

        return array_slice($result, 0, self::RECENT_HISTORY_LIMIT);
    }

    private function buildRecentDedupeKey(array $item): string
    {
        $context = (string)($item['context'] ?? 'dashboard');

        if ($context === 'space') {
            $guid = $item['spaceGuid'] ?? null;
            if (is_string($guid) && $guid !== '') {
                return 'space:' . $guid;
            }

            return 'space-url:' . (string)($item['url'] ?? '');
        }

        if ($context === 'profile') {
            return 'profile';
        }

        if ($context === 'dashboard') {
            return 'dashboard';
        }

        return $context . ':' . (string)($item['url'] ?? '');
    }

    private function normalizeRecentUrl(?string $url): string
    {
        if (!is_string($url) || $url === '') {
            return '/';
        }

        $parts = parse_url($url);

        if ($parts === false) {
            return rtrim($url, '/') ?: '/';
        }

        $path = $parts['path'] ?? '/';
        return rtrim($path, '/') ?: '/';
    }

    private function buildRecentLabel(string $context, ?Space $currentSpace): string
    {
        if ($context === 'space' && $currentSpace) {
            return $currentSpace->name;
        }
        if ($context === 'space') {
            return Yii::t('base', 'Space');
        }
        if ($context === 'spaces') {
            return Yii::t('SpaceModule.base', 'Spaces');
        }
        if ($context === 'admin') {
            return Yii::t('base', 'Administration');
        }
        if ($context === 'search') {
            return Yii::t('base', 'Search');
        }
        if ($context === 'notifications') {
            return Yii::t('base', 'Notifications');
        }
        if ($context === 'marketplace') {
            return Yii::t('base', 'Marketplace');
        }
        if ($context === 'mail') {
            return Yii::t('base', 'Messages');
        }
        if ($context === 'calendar') {
            return Yii::t('base', 'Calendar');
        }
        if ($context === 'people') {
            return Yii::t('base', 'Directory');
        }
        if ($context === 'profile') {
            return Yii::t('base', 'Profile');
        }
        return Yii::t('base', 'Dashboard');
    }

    private function buildRecentIcon(string $context): string
    {
        if ($context === 'mail') {
            return 'envelope';
        }
        if ($context === 'calendar') {
            return 'calendar';
        }
        if ($context === 'people') {
            return 'users';
        }
        if ($context === 'space') {
            return 'users';
        }
        if ($context === 'spaces') {
            return 'compass';
        }
        if ($context === 'admin') {
            return 'cog';
        }
        if ($context === 'search') {
            return 'search';
        }
        if ($context === 'notifications') {
            return 'bell';
        }
        if ($context === 'marketplace') {
            return 'shopping-bag';
        }
        if ($context === 'profile') {
            return 'user';
        }
        return 'dashboard';
    }

    private function getRecentSpacesByGuid(array $recentItems): array
    {
        $spaceGuids = [];
        foreach ($recentItems as $item) {
            if (($item['context'] ?? null) !== 'space') {
                continue;
            }
            $guid = $item['spaceGuid'] ?? null;
            if (is_string($guid) && $guid !== '') {
                $spaceGuids[] = $guid;
            }
        }

        if (empty($spaceGuids)) {
            return [];
        }

        return Space::find()
            ->where(['guid' => array_values(array_unique($spaceGuids))])
            ->indexBy('guid')
            ->all();
    }
}
