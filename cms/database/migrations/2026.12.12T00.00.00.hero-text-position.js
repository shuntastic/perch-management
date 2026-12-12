'use strict';

/**
 * Hero block: replaces the single `align` option (left | center) with three independent ones:
 * `positionX`, `positionY` and `textAlign`.
 *
 * Existing content keeps looking exactly as it did:
 *   align = left   -> positionX left,   positionY bottom, textAlign left
 *   align = center -> positionX center, positionY bottom, textAlign center
 *
 * `align` is renamed (not dropped) so values survive; the new columns are created here because this
 * runs before Strapi syncs the schema. Safe to run on a fresh database (no table yet) and idempotent.
 */
const TABLE = 'components_blocks_heroes';

module.exports = {
  async up(knex) {
    if (!(await knex.schema.hasTable(TABLE))) return;

    if (
      (await knex.schema.hasColumn(TABLE, 'align')) &&
      !(await knex.schema.hasColumn(TABLE, 'text_align'))
    ) {
      await knex.schema.alterTable(TABLE, (table) => table.renameColumn('align', 'text_align'));
    }
    for (const column of ['position_x', 'position_y']) {
      if (!(await knex.schema.hasColumn(TABLE, column))) {
        await knex.schema.alterTable(TABLE, (table) => table.string(column));
      }
    }

    if (await knex.schema.hasColumn(TABLE, 'text_align')) {
      await knex(TABLE).whereNull('position_x').where('text_align', 'center').update({ position_x: 'center' });
      await knex(TABLE).whereNull('text_align').update({ text_align: 'left' });
    }
    await knex(TABLE).whereNull('position_x').update({ position_x: 'left' });
    await knex(TABLE).whereNull('position_y').update({ position_y: 'bottom' });
  },

  async down() {
    // Forward-only: the new fields hold more information than `align` could.
  },
};
