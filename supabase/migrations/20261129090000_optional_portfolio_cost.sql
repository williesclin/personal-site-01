-- A broker's holdings snapshot can omit cost. NULL is distinct from a confirmed zero cost.
alter table private.portfolio_positions alter column unit_cost drop not null;
