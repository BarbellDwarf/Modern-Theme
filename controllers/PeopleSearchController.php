<?php

namespace humhub\modules\modernTheme\controllers;

use humhub\components\Controller;
use humhub\modules\user\models\User;
use humhub\modules\user\models\Profile;
use Yii;
use yii\helpers\Url;
use yii\web\ForbiddenHttpException;
use yii\web\Response;

/**
 * Authenticated JSON people search for the context switcher.
 */
class PeopleSearchController extends Controller
{
    public function actionIndex()
    {
        if (Yii::$app->user->isGuest) {
            throw new ForbiddenHttpException('Authentication required.');
        }

        Yii::$app->response->format = Response::FORMAT_JSON;

        $keyword = trim((string)Yii::$app->request->get('keyword', ''));
        if (mb_strlen($keyword) < 2) {
            return [];
        }

        try {
            $users = User::find()
                ->alias('u')
                ->innerJoin(Profile::tableName() . ' p', 'p.user_id = u.id')
                ->where(['u.status' => User::STATUS_ENABLED])
                ->andWhere(['or',
                    ['like', 'u.username', $keyword],
                    ['like', 'p.firstname', $keyword],
                    ['like', 'p.lastname', $keyword],
                ])
                ->orderBy(['p.firstname' => SORT_ASC, 'p.lastname' => SORT_ASC, 'u.username' => SORT_ASC])
                ->limit(8)
                ->all();
        } catch (\Exception $e) {
            Yii::error('People search failed: ' . $e->getMessage(), 'modern-theme');
            return [];
        }

        $results = [];
        foreach ($users as $user) {
            $name = (string)($user->displayName ?: $user->username);
            $url = method_exists($user, 'getUrl')
                ? $user->getUrl()
                : Url::to(['/user/profile', 'uguid' => $user->guid]);
            $profileImage = $user->getProfileImage();

            $results[] = [
                'name' => $name,
                'username' => (string)$user->username,
                'url' => $url,
                'avatar' => $profileImage ? $profileImage->getUrl() : '',
                'initials' => self::initialsFor($name),
            ];
        }

        return $results;
    }

    private static function initialsFor(string $name): string
    {
        $words = preg_split('/\s+/u', trim($name)) ?: [];
        $letters = '';
        foreach ($words as $word) {
            if ($word === '' || !preg_match('/^[\p{L}\p{N}]/u', $word)) {
                continue;
            }
            $letters .= mb_strtoupper(mb_substr($word, 0, 1));
            if (mb_strlen($letters) >= 2) {
                break;
            }
        }
        if ($letters === '' || mb_strlen($letters) === 1) {
            return mb_strtoupper(mb_substr(trim($name), 0, 2));
        }
        return $letters;
    }
}
