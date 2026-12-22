<?php

use humhub\components\Migration;

class m261219_000000_ensure_reaction_type_column extends Migration
{
    public function up()
    {
        $this->safeAddColumn('{{%like}}', 'reaction_type', $this->string(50)->notNull()->defaultValue('like'));
    }

    public function down()
    {
        // Core/older reaction migration owns this schema change; do not drop
        // reaction_type when rolling back this compatibility migration.
        return true;
    }
}
