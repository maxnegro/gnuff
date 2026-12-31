<?php

namespace App\Policies;

use App\Models\Rating;
use App\Models\User;

class RatingPolicy
{
    public function update(User $user, Rating $rating): bool
    {
        return $user->canAccessProductList($rating->product_list_id);
    }

    public function delete(User $user, Rating $rating): bool
    {
        return $user->canAccessProductList($rating->product_list_id);
    }
}
