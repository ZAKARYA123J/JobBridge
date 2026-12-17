<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'cloudinary' => [
        'url' => env('CLOUDINARY_URL'),
        'cloud_name' => env('CLOUDINARY_CLOUD_NAME'),
        'api_key' => env('CLOUDINARY_API_KEY'),
        'api_secret' => env('CLOUDINARY_API_SECRET'),
        'folder' => env('CLOUDINARY_FOLDER', 'jobbridge'),
    ],

    'video' => [
        'websocket_url' => env('VIDEO_SERVER_WS_URL', 'ws://localhost:8080/ws'),
        'internal_url' => env('VIDEO_SERVER_INTERNAL_URL', 'http://localhost:8080'),
        'internal_secret' => env('VIDEO_WEBHOOK_SECRET'),
        'jwt_private_key_path' => env('VIDEO_JWT_PRIVATE_KEY_PATH', storage_path('keys/video-jwt-private.pem')),
        'jwt_issuer' => env('VIDEO_JWT_ISSUER', 'jobbridge-video'),
        'jwt_audience' => env('VIDEO_JWT_AUDIENCE', 'jobbridge-video'),
        'token_ttl' => (int) env('VIDEO_JWT_TTL', 300),
        'webhook_tolerance' => (int) env('VIDEO_WEBHOOK_TOLERANCE', 300),
    ],

];
