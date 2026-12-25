<?php

use humhub\components\Migration;

class uninstall extends Migration
{
    public function up()
    {
        $schema = $this->db->getTableSchema('{{%like}}', true);
        if ($schema !== null) {
            $this->safeDropIndex('unique-object-user-reaction', '{{%like}}');
            $this->safeDropIndex('idx_unique_user_reaction', '{{%like}}');

            if ($schema->getColumn('object_model') !== null && $schema->getColumn('object_id') !== null) {
                $this->safeCreateIndex(
                    'unique-object-user',
                    '{{%like}}',
                    ['object_model', 'object_id', 'created_by'],
                    true
                );
            }

            $this->safeDropColumn('{{%like}}', 'reaction_type');
        }

        // Remove module-scoped settings and base settings owned by this module.
        $this->delete('{{%setting}}', ['module_id' => ['modern-theme', 'modern-theme-2026', 'modernTheme', 'modernTheme2026']]);
        $this->delete('{{%setting}}', [
            'module_id' => 'base',
            'name' => [
                'peopleNavLabel', 'mobileNavLabels', 'mobileMoreAutoModules',
                'mobileMoreHiddenModuleIds', 'mobileHeaderTitle', 'mailEnterToSend',
                'mailFontScale', 'mailFormattingBar', 'dashboardComposerSpaceId',
            ],
        ]);
    }

    public function down()
    {
        echo "uninstall does not support migration down.\n";
        return false;
    }
}
