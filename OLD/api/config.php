<?php
declare(strict_types=1);

/**
 * Local (XAMPP): use gym_tracker + your MySQL user.
 * Production (Namecheap): use cPanel MySQL credentials.
 */
const DB_HOST = 'localhost';
const DB_NAME = 'gym_tracker';
const DB_USER = 'gym';
const DB_PASS = 'gym';

/** Single-user placeholder until auth is added. */
const DEFAULT_USER_ID = 'default';

/** Set true for local debugging (shows DB error details in API responses). */
const API_DEBUG = true;

