<?php

use App\Http\Controllers\Api\AdminCatalogController;
use App\Http\Controllers\Api\AdminDashboardController;
use App\Http\Controllers\Api\AdminOfferController;
use App\Http\Controllers\Api\AdminOrganizationController;
use App\Http\Controllers\Api\AdminUserController;
use App\Http\Controllers\Api\ApplicationController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BroadcastingController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\ConversationController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\InterviewController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OfferController;
use App\Http\Controllers\Api\OrganizationController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\SavedOfferController;
use App\Http\Controllers\Api\SavedSearchController;
use App\Http\Controllers\Api\VideoEventController;
use App\Http\Controllers\Api\VideoInterviewController;
use App\Http\Controllers\Auth\NewPasswordController;
use App\Http\Controllers\Auth\PasswordResetLinkController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
Route::post('/forgot-password', [PasswordResetLinkController::class, 'store'])->middleware('throttle:6,1');
Route::post('/reset-password', [NewPasswordController::class, 'store'])->middleware('throttle:6,1');
Route::get('/verify-email/{id}/{hash}', [AuthController::class, 'verifyEmail'])
    ->middleware(['signed', 'throttle:6,1'])
    ->name('api.verification.verify');

Route::get('/catalog', [CatalogController::class, 'index']);

Route::get('/organizations', [OrganizationController::class, 'index']);
Route::get('/organizations/{organization}', [OrganizationController::class, 'show']);

Route::get('/offers', [OfferController::class, 'index']);
Route::get('/offers/recommended', [OfferController::class, 'recommended']);
Route::get('/offers/{offer}/similar', [OfferController::class, 'similar']);
Route::get('/offers/{offer}', [OfferController::class, 'show']);

Route::post('/internal/video-events', [VideoEventController::class, 'handle'])->name('internal.video-events');

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/user', fn (Request $request) => $request->user());
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/email/verification-notification', [AuthController::class, 'sendVerificationNotification'])
        ->middleware('throttle:6,1');

    Route::get('/profile', [ProfileController::class, 'show']);
    Route::put('/profile', [ProfileController::class, 'update']);
    Route::post('/profile/avatar', [ProfileController::class, 'updateAvatar']);
    Route::delete('/profile/avatar', [ProfileController::class, 'destroyAvatar']);
    Route::post('/profile/complete', [ProfileController::class, 'completeProfile']);
    Route::post('/profile/cv', [ProfileController::class, 'updateCv']);
    Route::get('/profile/cv', [ProfileController::class, 'downloadCv']);
    Route::delete('/profile/cv', [ProfileController::class, 'destroyCv']);
    Route::get('/profile/cvs', [ProfileController::class, 'show']);
    Route::post('/profile/cvs', [ProfileController::class, 'storeCv']);
    Route::put('/profile/cvs/{cv}/default', [ProfileController::class, 'setDefaultCv']);
    Route::delete('/profile/cvs/{cv}', [ProfileController::class, 'destroyCvRecord']);
    Route::put('/profile/password', [ProfileController::class, 'updatePassword']);
    Route::delete('/profile', [ProfileController::class, 'destroy']);

    Route::post('/organizations', [OrganizationController::class, 'store']);
    Route::match(['put', 'post'], '/organizations/{organization}', [OrganizationController::class, 'update']);
    Route::get('/organizations/{organization}/members', [OrganizationController::class, 'members']);
    Route::post('/organizations/{organization}/members', [OrganizationController::class, 'addMember']);
    Route::delete('/organizations/{organization}/members/{user}', [OrganizationController::class, 'removeMember']);
    Route::post('/organizations/{organization}/follow', [OrganizationController::class, 'follow']);
    Route::delete('/organizations/{organization}/follow', [OrganizationController::class, 'unfollow']);

    Route::post('/offers', [OfferController::class, 'store']);
    Route::put('/offers/{offer}', [OfferController::class, 'update']);
    Route::delete('/offers/{offer}', [OfferController::class, 'destroy']);
    Route::post('/offers/{offer}/status', [OfferController::class, 'updateStatus']);

    Route::get('/saved-offers', [SavedOfferController::class, 'index']);
    Route::post('/saved-offers/{offer}', [SavedOfferController::class, 'store']);
    Route::delete('/saved-offers/{offer}', [SavedOfferController::class, 'destroy']);

    Route::get('/applications', [ApplicationController::class, 'index']);
    Route::get('/applications/export', [ApplicationController::class, 'export']);
    Route::get('/applications/compare', [ApplicationController::class, 'compare']);
    Route::post('/applications/{offer}', [ApplicationController::class, 'store']);
    Route::get('/applications/{application}', [ApplicationController::class, 'show']);
    Route::put('/applications/{application}', [ApplicationController::class, 'update']);
    Route::delete('/applications/{application}', [ApplicationController::class, 'destroy']);
    Route::post('/applications/{application}/withdraw', [ApplicationController::class, 'withdraw']);
    Route::post('/applications/{application}/notes', [ApplicationController::class, 'storeNote']);
    Route::get('/applications/{application}/cv', [ApplicationController::class, 'cv'])->name('applications.cv');
    Route::get('/applications/{application}/video', [ApplicationController::class, 'video'])->name('applications.video');

    Route::get('/interviews', [InterviewController::class, 'index']);
    Route::get('/interviews/{interview}', [InterviewController::class, 'show']);
    Route::post('/interviews/{interview}/video-token', [VideoInterviewController::class, 'token'])->name('interviews.video-token');
    Route::post('/applications/{application}/interviews', [InterviewController::class, 'store']);
    Route::put('/interviews/{interview}', [InterviewController::class, 'update']);
    Route::post('/interviews/{interview}/cancel', [InterviewController::class, 'cancel']);
    Route::post('/interviews/{interview}/respond', [InterviewController::class, 'respond']);
    Route::delete('/interviews/{interview}', [InterviewController::class, 'destroy']);

    Route::get('/saved-searches', [SavedSearchController::class, 'index']);
    Route::post('/saved-searches', [SavedSearchController::class, 'store']);
    Route::put('/saved-searches/{savedSearch}', [SavedSearchController::class, 'update']);
    Route::delete('/saved-searches/{savedSearch}', [SavedSearchController::class, 'destroy']);

    Route::get('/dashboard', [DashboardController::class, 'index']);

    Route::post('/broadcasting/auth', [BroadcastingController::class, 'authenticate']);

    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllAsRead']);
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'markAsRead']);

    Route::get('/conversations', [ConversationController::class, 'index']);
    Route::post('/conversations', [ConversationController::class, 'store']);
    Route::get('/conversations/{conversation}/messages', [ConversationController::class, 'messages']);
    Route::post('/conversations/{conversation}/messages', [ConversationController::class, 'send']);
    Route::post('/conversations/{conversation}/read', [ConversationController::class, 'read']);
    Route::get('/chat/contacts', [ConversationController::class, 'contacts']);
});

Route::middleware(['auth:sanctum', 'admin'])
    ->prefix('admin')
    ->group(function (): void {
        Route::get('/dashboard', [AdminDashboardController::class, 'index']);
        Route::get('/users', [AdminUserController::class, 'index']);
        Route::post('/users', [AdminUserController::class, 'store']);
        Route::put('/users/{user}', [AdminUserController::class, 'update']);
        Route::delete('/users/{user}', [AdminUserController::class, 'destroy']);

        Route::get('/organizations', [AdminOrganizationController::class, 'index']);
        Route::patch('/organizations/{organization}/verify', [AdminOrganizationController::class, 'verify']);
        Route::delete('/organizations/{organization}', [AdminOrganizationController::class, 'destroy']);

        Route::get('/offers', [AdminOfferController::class, 'index']);
        Route::post('/offers/{offer}/status', [AdminOfferController::class, 'updateStatus']);
        Route::delete('/offers/{offer}', [AdminOfferController::class, 'destroy']);

        Route::post('/skills', [AdminCatalogController::class, 'storeSkill']);
        Route::delete('/skills/{skill}', [AdminCatalogController::class, 'destroySkill']);
        Route::post('/sectors', [AdminCatalogController::class, 'storeSector']);
        Route::delete('/sectors/{sector}', [AdminCatalogController::class, 'destroySector']);
        Route::post('/cities', [AdminCatalogController::class, 'storeCity']);
        Route::delete('/cities/{city}', [AdminCatalogController::class, 'destroyCity']);
    });
