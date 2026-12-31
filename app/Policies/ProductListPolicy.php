<?php

namespace App\Policies;

use App\Models\ProductList;
use App\Models\User;

class ProductListPolicy
{
    public function view(User $user, ProductList $list): bool
    {
        return $user->canAccessProductList($list->id);
    }

    public function update(User $user, ProductList $list): bool
    {
        return $list->owner_id === $user->id;
    }

    /**
     * Il proprietario può rimuovere i membri, ogni membro può uscire. Il proprietario non è rimovibile.
     */
    public function removeMember(User $user, ProductList $list, User $member): bool
    {
        return $member->id !== $list->owner_id
            && in_array($user->id, [$list->owner_id, $member->id], true);
    }

    public function delete(User $user, ProductList $list): bool
    {
        return $list->owner_id === $user->id;
    }
}
