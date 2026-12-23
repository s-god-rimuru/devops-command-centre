ALTER TABLE agents
    ADD COLUMN architecture VARCHAR(50) NULL,
    ADD COLUMN ip_address VARCHAR(45) NULL,
    ADD COLUMN cpu_cores INT NULL,
    ADD COLUMN memory_bytes BIGINT NULL,
    ADD COLUMN inventory_updated_at TIMESTAMP(6) NULL;
